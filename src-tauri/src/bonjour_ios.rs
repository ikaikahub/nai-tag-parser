// sync's Bonjour on iOS. apps there can't send multicast themselves without an entitlement Apple has to approve, but
// they can ask the system's Bonjour service (dns_sd) to announce and look up a type listed under NSBonjourServices
use std::ffi::{CStr, CString, c_char, c_void};
use std::net::{Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::time::Duration;
use tauri::AppHandle;

type ServiceRef = *mut c_void;
type ErrorType = i32;

const SERVICE_TYPE: &CStr = c"_bocchitagger._tcp";
const FLAG_ADD: u32 = 0x2;
const FLAG_SHARE_CONNECTION: u32 = 0x4000;
const PROTOCOL_IPV4: u32 = 0x1;
// how often the loop checks whether sync was turned off
const POLL_MS: i32 = 500;

type RegisterReply = extern "C" fn(ServiceRef, u32, ErrorType, *const c_char, *const c_char, *const c_char, *mut c_void);
type BrowseReply = extern "C" fn(ServiceRef, u32, u32, ErrorType, *const c_char, *const c_char, *const c_char, *mut c_void);
type ResolveReply =
    extern "C" fn(ServiceRef, u32, u32, ErrorType, *const c_char, *const c_char, u16, u16, *const u8, *mut c_void);
type AddrInfoReply = extern "C" fn(ServiceRef, u32, u32, ErrorType, *const c_char, *const libc::sockaddr, u32, *mut c_void);

unsafe extern "C" {
    fn DNSServiceCreateConnection(service: *mut ServiceRef) -> ErrorType;
    fn DNSServiceRefSockFD(service: ServiceRef) -> i32;
    fn DNSServiceProcessResult(service: ServiceRef) -> ErrorType;
    fn DNSServiceRefDeallocate(service: ServiceRef);
    fn DNSServiceRegister(
        service: *mut ServiceRef,
        flags: u32,
        interface: u32,
        name: *const c_char,
        service_type: *const c_char,
        domain: *const c_char,
        host: *const c_char,
        port: u16,
        txt_length: u16,
        txt: *const c_void,
        reply: RegisterReply,
        context: *mut c_void,
    ) -> ErrorType;
    fn DNSServiceBrowse(
        service: *mut ServiceRef,
        flags: u32,
        interface: u32,
        service_type: *const c_char,
        domain: *const c_char,
        reply: BrowseReply,
        context: *mut c_void,
    ) -> ErrorType;
    fn DNSServiceResolve(
        service: *mut ServiceRef,
        flags: u32,
        interface: u32,
        name: *const c_char,
        service_type: *const c_char,
        domain: *const c_char,
        reply: ResolveReply,
        context: *mut c_void,
    ) -> ErrorType;
    fn DNSServiceGetAddrInfo(
        service: *mut ServiceRef,
        flags: u32,
        interface: u32,
        protocol: u32,
        host: *const c_char,
        reply: AddrInfoReply,
        context: *mut c_void,
    ) -> ErrorType;
    fn TXTRecordGetValuePtr(txt_length: u16, txt: *const u8, key: *const c_char, value_length: *mut u8) -> *const u8;
}

pub struct Discovery {
    stop: Arc<AtomicBool>,
}

// what every callback gets. it lives as long as the connection, which the loop's thread owns
struct Shared {
    app: AppHandle,
    connection: ServiceRef,
}

// a resolved device waiting for its address
struct Pending {
    shared: *const Shared,
    id: String,
    name: String,
    fullname: String,
    port: u16,
}

// a TXT record is a list of length-prefixed key=value strings
fn txt_record(properties: &[(&str, &str)]) -> Vec<u8> {
    let mut record = Vec::new();
    for (key, value) in properties {
        let entry = format!("{key}={value}");
        let bytes = &entry.as_bytes()[..entry.len().min(255)];
        record.push(bytes.len() as u8);
        record.extend_from_slice(bytes);
    }
    record
}

unsafe fn txt_value(txt_length: u16, txt: *const u8, key: &CStr) -> Option<String> {
    let mut length = 0u8;
    let value = unsafe { TXTRecordGetValuePtr(txt_length, txt, key.as_ptr(), &mut length) };
    if value.is_null() {
        return None;
    }
    let bytes = unsafe { std::slice::from_raw_parts(value, length as usize) };
    Some(String::from_utf8_lossy(bytes).into_owned())
}

extern "C" fn registered(_: ServiceRef, _: u32, error: ErrorType, _: *const c_char, _: *const c_char, _: *const c_char, _: *mut c_void) {
    if error != 0 {
        eprintln!("Bonjour couldn't announce this device: {error}");
    }
}

extern "C" fn browsed(
    _: ServiceRef,
    flags: u32,
    interface: u32,
    error: ErrorType,
    name: *const c_char,
    service_type: *const c_char,
    domain: *const c_char,
    context: *mut c_void,
) {
    if error != 0 {
        return;
    }
    let shared = context as *const Shared;
    if flags & FLAG_ADD == 0 {
        let name = unsafe { CStr::from_ptr(name) }.to_string_lossy();
        crate::sync::lost_peer(unsafe { &(*shared).app }, &name);
        return;
    }
    let mut resolve = unsafe { (*shared).connection };
    unsafe {
        DNSServiceResolve(&mut resolve, FLAG_SHARE_CONNECTION, interface, name, service_type, domain, resolved, context);
    }
}

extern "C" fn resolved(
    resolve: ServiceRef,
    _: u32,
    interface: u32,
    error: ErrorType,
    _: *const c_char,
    host: *const c_char,
    port: u16,
    txt_length: u16,
    txt: *const u8,
    context: *mut c_void,
) {
    // one answer is enough
    unsafe { DNSServiceRefDeallocate(resolve) };
    if error != 0 {
        return;
    }
    let shared = context as *const Shared;
    let Some(id) = (unsafe { txt_value(txt_length, txt, c"id") }) else { return };
    // the browse callback reports a device leaving by its instance name, which is its id
    let pending = Box::new(Pending {
        shared,
        name: unsafe { txt_value(txt_length, txt, c"name") }.unwrap_or_else(|| "Unknown device".into()),
        fullname: id.clone(),
        id,
        port: u16::from_be(port),
    });
    let mut lookup = unsafe { (*shared).connection };
    let pending = Box::into_raw(pending);
    let started = unsafe {
        DNSServiceGetAddrInfo(&mut lookup, FLAG_SHARE_CONNECTION, interface, PROTOCOL_IPV4, host, found_address, pending.cast())
    };
    if started != 0 {
        drop(unsafe { Box::from_raw(pending) });
    }
}

extern "C" fn found_address(
    lookup: ServiceRef,
    _: u32,
    _: u32,
    error: ErrorType,
    _: *const c_char,
    address: *const libc::sockaddr,
    _: u32,
    context: *mut c_void,
) {
    // only the first answer is used. ending the lookup here means no later callback gets the freed context
    unsafe { DNSServiceRefDeallocate(lookup) };
    let pending = unsafe { Box::from_raw(context as *mut Pending) };
    if error != 0 || address.is_null() || unsafe { (*address).sa_family } as i32 != libc::AF_INET {
        return;
    }
    let ipv4 = unsafe { &*(address as *const libc::sockaddr_in) };
    let ip = Ipv4Addr::from(u32::from_be(ipv4.sin_addr.s_addr));
    let app = unsafe { &(*pending.shared).app };
    crate::sync::found_peer(app, pending.id, pending.name, pending.fullname, SocketAddr::from((ip, pending.port)));
}

impl Discovery {
    // dns_sd's references aren't thread safe, so one thread sets everything up, answers its callbacks and tears it down
    pub fn start(app: AppHandle, device_id: String, name: String, port: u16) -> Result<Self, Box<dyn std::error::Error>> {
        let stop = Arc::new(AtomicBool::new(false));
        let stopping = stop.clone();
        let (started, result) = mpsc::channel::<Result<(), String>>();
        std::thread::spawn(move || {
            let mut connection: ServiceRef = std::ptr::null_mut();
            if unsafe { DNSServiceCreateConnection(&mut connection) } != 0 {
                let _ = started.send(Err("Couldn't connect to Bonjour".into()));
                return;
            }
            let shared = Box::into_raw(Box::new(Shared { app, connection }));
            let instance = CString::new(device_id.clone()).unwrap_or_default();
            let txt = txt_record(&[("id", &device_id), ("name", &name)]);
            let mut register = connection;
            let mut browse = connection;
            let error = unsafe {
                let registered_error = DNSServiceRegister(
                    &mut register,
                    FLAG_SHARE_CONNECTION,
                    0,
                    instance.as_ptr(),
                    SERVICE_TYPE.as_ptr(),
                    std::ptr::null(),
                    std::ptr::null(),
                    port.to_be(),
                    txt.len() as u16,
                    txt.as_ptr().cast(),
                    registered,
                    std::ptr::null_mut(),
                );
                if registered_error != 0 {
                    registered_error
                } else {
                    DNSServiceBrowse(&mut browse, FLAG_SHARE_CONNECTION, 0, SERVICE_TYPE.as_ptr(), std::ptr::null(), browsed, shared.cast())
                }
            };
            if error != 0 {
                unsafe {
                    DNSServiceRefDeallocate(connection);
                    drop(Box::from_raw(shared));
                }
                let _ = started.send(Err(format!("Bonjour error {error}")));
                return;
            }
            let _ = started.send(Ok(()));

            let socket = unsafe { DNSServiceRefSockFD(connection) };
            while !stopping.load(Ordering::Relaxed) {
                let mut poll = libc::pollfd { fd: socket, events: libc::POLLIN, revents: 0 };
                let ready = unsafe { libc::poll(&mut poll, 1, POLL_MS) };
                if ready > 0 && unsafe { DNSServiceProcessResult(connection) } != 0 {
                    break;
                }
            }
            // ends the announcement and every lookup still running on the connection
            unsafe {
                DNSServiceRefDeallocate(connection);
                drop(Box::from_raw(shared));
            }
        });
        result.recv_timeout(Duration::from_secs(5)).map_err(|error| error.to_string())??;
        Ok(Self { stop })
    }

    pub fn shutdown(&self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

// stopping sync drops it, so the thread also ends if shutdown wasn't called
impl Drop for Discovery {
    fn drop(&mut self) {
        self.shutdown();
    }
}
