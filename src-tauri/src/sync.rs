// lets Bocchi Tagger on other devices import this one's overlays and settings. each open app with sync on serves what
// it has over HTTP and finds the others with Bonjour. the app decides what to import, nothing here changes its data
use axum::extract::State;
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::hash::{BuildHasher, Hasher, RandomState};
use std::net::SocketAddr;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_http::reqwest;

const PORT: u16 = 8199;
#[cfg(not(target_os = "ios"))]
const SERVICE_TYPE: &str = "_bocchitagger._tcp.local.";

// what's kept in sync.json
#[derive(Default, Serialize, Deserialize)]
struct Saved {
    #[serde(default)]
    device_id: String,
}

#[derive(Clone, Serialize)]
pub struct Peer {
    #[serde(skip)]
    address: SocketAddr,
    #[serde(skip)]
    fullname: String,
    id: String,
    name: String,
}

pub struct SyncState {
    device_id: String,
    // what the app shares, as it last sent it
    shared: Mutex<Value>,
    // by device id
    peers: Mutex<HashMap<String, Peer>>,
    running: Mutex<Option<Running>>,
}

// the server and Bonjour while sync is on. dropping it stops the server
struct Running {
    _stop_server: tokio::sync::oneshot::Sender<()>,
    #[cfg(not(target_os = "ios"))]
    discovery: mdns_sd::ServiceDaemon,
    #[cfg(target_os = "ios")]
    discovery: crate::bonjour_ios::Discovery,
}

fn emit_peers(app: &AppHandle) {
    let _ = app.emit("sync-peers", sync_peers(app.state()));
}

fn random_id() -> String {
    format!("{:016x}", RandomState::new().build_hasher().finish())
}

// what other devices list this one as
#[cfg(desktop)]
fn device_name() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "Bocchi Tagger".into())
}

#[cfg(target_os = "android")]
fn device_name() -> String {
    std::process::Command::new("getprop")
        .arg("ro.product.model")
        .output()
        .ok()
        .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_string())
        .filter(|model| !model.is_empty())
        .unwrap_or_else(|| "Android".into())
}

// iPhone or iPad. the name the user gave it needs an entitlement since iOS 16
#[cfg(target_os = "ios")]
fn device_name() -> String {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};
    unsafe {
        let device: *mut AnyObject = msg_send![class!(UIDevice), currentDevice];
        let model: *mut AnyObject = msg_send![device, model];
        let text: *const std::ffi::c_char = msg_send![model, UTF8String];
        if text.is_null() { "iPad".into() } else { std::ffi::CStr::from_ptr(text).to_string_lossy().into_owned() }
    }
}

// a device showed up on the network. fullname is how its leaving is reported
pub(crate) fn found_peer(app: &AppHandle, id: String, name: String, fullname: String, address: SocketAddr) {
    let state = app.state::<SyncState>();
    if id == state.device_id {
        return;
    }
    let is_new = state.peers.lock().expect("peers lock").insert(id.clone(), Peer { address, fullname, id: id.clone(), name }).is_none();
    emit_peers(app);
    if is_new {
        let _ = app.emit("sync-peer-found", id);
    }
}

pub(crate) fn lost_peer(app: &AppHandle, fullname: &str) {
    app.state::<SyncState>().peers.lock().expect("peers lock").retain(|_, peer| peer.fullname != fullname);
    emit_peers(app);
}

// sync stays off until the app turns it on, so a device that doesn't use it never opens a port
pub fn init(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let path = app.path().app_data_dir()?.join("sync.json");
    let mut saved: Saved = fs::read(&path).ok().and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default();
    if saved.device_id.is_empty() {
        saved.device_id = random_id();
        fs::write(&path, serde_json::to_vec(&saved)?)?;
    }
    app.manage(SyncState {
        device_id: saved.device_id,
        shared: Mutex::new(Value::Null),
        peers: Mutex::default(),
        running: Mutex::default(),
    });
    Ok(())
}

fn run(app: &AppHandle) -> Result<Running, Box<dyn std::error::Error>> {
    // the usual port, or any free one if it's taken. Bonjour tells the others which
    let listener = std::net::TcpListener::bind(("0.0.0.0", PORT)).or_else(|_| std::net::TcpListener::bind(("0.0.0.0", 0)))?;
    listener.set_nonblocking(true)?;
    let port = listener.local_addr()?.port();
    let router = Router::new().route("/shared", get(serve_shared)).with_state(app.clone());
    let (stop_server, stopped) = tokio::sync::oneshot::channel::<()>();
    tauri::async_runtime::spawn(async move {
        match tokio::net::TcpListener::from_std(listener) {
            Ok(listener) => {
                let served = axum::serve(listener, router).with_graceful_shutdown(async {
                    let _ = stopped.await;
                });
                if let Err(error) = served.await {
                    eprintln!("Sync server stopped: {error}");
                }
            }
            Err(error) => eprintln!("Sync server couldn't start: {error}"),
        }
    });

    let device_id = app.state::<SyncState>().device_id.clone();
    #[cfg(not(target_os = "ios"))]
    let discovery = discover(app.clone(), device_id, port)?;
    #[cfg(target_os = "ios")]
    let discovery = crate::bonjour_ios::Discovery::start(app.clone(), device_id, device_name(), port)?;
    Ok(Running { _stop_server: stop_server, discovery })
}

async fn serve_shared(State(app): State<AppHandle>) -> Json<Value> {
    Json(app.state::<SyncState>().shared.lock().expect("shared lock").clone())
}

// announces this app on the network and reports every other one that shows up, until the daemon shuts down.
// iOS only allows Bonjour through Apple's own API, see bonjour_ios.rs
#[cfg(not(target_os = "ios"))]
fn discover(app: AppHandle, device_id: String, port: u16) -> Result<mdns_sd::ServiceDaemon, Box<dyn std::error::Error>> {
    use mdns_sd::{ServiceDaemon, ServiceEvent, ServiceInfo};

    let daemon = ServiceDaemon::new()?;
    let name = device_name();
    let properties = [("id", device_id.as_str()), ("name", name.as_str())];
    let info = ServiceInfo::new(SERVICE_TYPE, &device_id, &format!("{device_id}.local."), "", port, &properties[..])?.enable_addr_auto();
    daemon.register(info)?;
    let events = daemon.browse(SERVICE_TYPE)?;

    std::thread::spawn(move || {
        while let Ok(event) = events.recv() {
            match event {
                ServiceEvent::ServiceResolved(service) => {
                    let Some(id) = service.get_property_val_str("id").map(str::to_string) else { continue };
                    let Some(ip) = service.get_addresses_v4().into_iter().next() else { continue };
                    let name = service.get_property_val_str("name").unwrap_or("Unknown device").to_string();
                    found_peer(&app, id, name, service.fullname.clone(), SocketAddr::from((ip, service.port)));
                }
                ServiceEvent::ServiceRemoved(_, fullname) => lost_peer(&app, &fullname),
                _ => {}
            }
        }
    });
    Ok(daemon)
}

#[tauri::command]
pub fn sync_set_enabled(app: AppHandle, sync: tauri::State<SyncState>, enabled: bool) -> Result<(), String> {
    let mut running = sync.running.lock().expect("sync running lock");
    if enabled {
        if running.is_none() {
            *running = Some(run(&app).map_err(|error| error.to_string())?);
        }
        return Ok(());
    }
    // shutting Bonjour down tells the others this device is gone
    if let Some(stopped) = running.as_ref() {
        let _ = stopped.discovery.shutdown();
    }
    *running = None;
    drop(running);
    sync.peers.lock().expect("peers lock").clear();
    emit_peers(&app);
    Ok(())
}

// what other devices can import from this one, sent by the app whenever it changes
#[tauri::command]
pub fn sync_share(sync: tauri::State<SyncState>, shared: Value) {
    *sync.shared.lock().expect("shared lock") = shared;
}

// what a found device shares
#[tauri::command]
pub async fn sync_fetch(app: AppHandle, device: String) -> Result<Value, String> {
    static CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();
    let address = app
        .state::<SyncState>()
        .peers
        .lock()
        .expect("peers lock")
        .get(&device)
        .map(|peer| peer.address)
        .ok_or("That device is no longer on the network")?;
    let client = CLIENT.get_or_init(|| reqwest::Client::builder().timeout(Duration::from_secs(10)).build().unwrap_or_default());
    let response = client
        .get(format!("http://{address}/shared"))
        .send()
        .await
        .and_then(|response| response.error_for_status())
        .map_err(|error| error.to_string())?;
    serde_json::from_slice(&response.bytes().await.map_err(|error| error.to_string())?).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn sync_peers(sync: tauri::State<SyncState>) -> Vec<Peer> {
    let mut peers: Vec<Peer> = sync.peers.lock().expect("peers lock").values().cloned().collect();
    peers.sort_by(|first, second| first.name.cmp(&second.name));
    peers
}
