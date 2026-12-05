// keeps overlays, ComfyUI addresses and the API key the same on every device. there's no main copy: each open app
// serves its entries over HTTP, finds the others with Bonjour, and on every sync both sides keep the newest entry of
// each key. that merge doesn't care who syncs with whom or in what order, so every device ends up the same
use axum::extract::State;
use axum::routing::post;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::hash::{BuildHasher, Hasher, RandomState};
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_http::reqwest;

const PORT: u16 = 8199;
#[cfg(not(target_os = "ios"))]
const SERVICE_TYPE: &str = "_bocchitagger._tcp.local.";

// a hybrid clock: wall time, but never behind a stamp this device has already seen, so a device whose clock is slow
// still gets later stamps than the entries it knows of. the counter orders edits within one millisecond and the
// device id breaks ties, so two devices always agree on which entry is newer
#[derive(Clone, Default, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Stamp {
    time: u64,
    counter: u32,
    device: String,
}

// a null value is a deletion, kept so an older copy elsewhere doesn't bring the entry back
#[derive(Clone, Serialize, Deserialize)]
pub struct Entry {
    stamp: Stamp,
    value: Value,
}

#[derive(Default, Serialize, Deserialize)]
struct Saved {
    device_id: String,
    clock: Stamp,
    // whether the app's data has been recorded once. what a device had before syncing gets the oldest possible
    // stamp, so a new device's empty API key never replaces a real one
    recorded: bool,
    entries: BTreeMap<String, Entry>,
}

impl Saved {
    fn tick(&mut self) -> Stamp {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |since| since.as_millis() as u64);
        if now > self.clock.time {
            self.clock = Stamp { time: now, counter: 0, device: self.device_id.clone() };
        } else {
            self.clock.counter += 1;
            self.clock.device = self.device_id.clone();
        }
        self.clock.clone()
    }

    // the app's whole synced state. a key that's gone from it was deleted
    fn record(&mut self, current: Map<String, Value>) -> bool {
        let before_sync = !self.recorded;
        self.recorded = true;
        let deleted: Vec<String> = self
            .entries
            .iter()
            .filter(|(key, entry)| !entry.value.is_null() && !current.contains_key(*key))
            .map(|(key, _)| key.clone())
            .collect();
        let changed: Vec<(String, Value)> = deleted
            .into_iter()
            .map(|key| (key, Value::Null))
            .chain(current.into_iter().filter(|(key, value)| self.entries.get(key).is_none_or(|entry| entry.value != *value)))
            .collect();
        for (key, value) in &changed {
            let stamp = if before_sync { Stamp { device: self.device_id.clone(), ..Stamp::default() } } else { self.tick() };
            self.entries.insert(key.clone(), Entry { stamp, value: value.clone() });
        }
        !changed.is_empty()
    }

    // keeps the newer of each entry, and returns the ones that changed here
    fn merge(&mut self, incoming: BTreeMap<String, Entry>) -> Map<String, Value> {
        let mut changed = Map::new();
        for (key, entry) in incoming {
            if self.entries.get(&key).is_some_and(|saved| saved.stamp >= entry.stamp) {
                continue;
            }
            if entry.stamp > self.clock {
                self.clock = entry.stamp.clone();
            }
            changed.insert(key.clone(), entry.value.clone());
            self.entries.insert(key, entry);
        }
        changed
    }

    // the entries the other device is missing or has an older copy of
    fn newer_than(&self, theirs: &BTreeMap<String, Entry>) -> BTreeMap<String, Entry> {
        self.entries
            .iter()
            .filter(|(key, entry)| theirs.get(*key).is_none_or(|their| entry.stamp > their.stamp))
            .map(|(key, entry)| (key.clone(), entry.clone()))
            .collect()
    }
}

// what both sides send: the asking device everything it has, the answering one what the asker is missing
#[derive(Serialize, Deserialize)]
struct Message {
    device: String,
    entries: BTreeMap<String, Entry>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Peer {
    #[serde(skip)]
    address: SocketAddr,
    #[serde(skip)]
    fullname: String,
    id: String,
    name: String,
    last_synced: Option<u64>,
}

pub struct SyncState {
    path: PathBuf,
    saved: Mutex<Saved>,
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

impl SyncState {
    fn save(&self, saved: &Saved) {
        match serde_json::to_vec(saved) {
            Ok(bytes) => {
                if let Err(error) = fs::write(&self.path, bytes) {
                    eprintln!("Couldn't save sync state: {error}");
                }
            }
            Err(error) => eprintln!("Couldn't save sync state: {error}"),
        }
    }

    // merges what came in and tells the app about the entries that changed
    fn take(&self, app: &AppHandle, incoming: BTreeMap<String, Entry>) {
        let mut saved = self.saved.lock().expect("sync state lock");
        let changed = saved.merge(incoming);
        if changed.is_empty() {
            return;
        }
        self.save(&saved);
        drop(saved);
        let _ = app.emit("sync-received", changed);
    }

    fn mark_synced(&self, app: &AppHandle, device: &str) {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |since| since.as_millis() as u64);
        if let Some(peer) = self.peers.lock().expect("peers lock").get_mut(device) {
            peer.last_synced = Some(now);
        }
        emit_peers(app);
    }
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
    if id == state.saved.lock().expect("sync state lock").device_id {
        return;
    }
    let mut peers = state.peers.lock().expect("peers lock");
    let last_synced = peers.get(&id).and_then(|peer| peer.last_synced);
    peers.insert(id.clone(), Peer { address, fullname, id: id.clone(), name, last_synced });
    drop(peers);
    emit_peers(app);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(error) = sync_with(&app, &id, address).await {
            eprintln!("Couldn't sync with {address}: {error}");
        }
    });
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
    }
    app.manage(SyncState { path, saved: Mutex::new(saved), peers: Mutex::default(), running: Mutex::default() });
    Ok(())
}

fn run(app: &AppHandle) -> Result<Running, Box<dyn std::error::Error>> {
    // the usual port, or any free one if it's taken. Bonjour tells the others which
    let listener = std::net::TcpListener::bind(("0.0.0.0", PORT)).or_else(|_| std::net::TcpListener::bind(("0.0.0.0", 0)))?;
    listener.set_nonblocking(true)?;
    let port = listener.local_addr()?.port();
    let router = Router::new().route("/sync", post(answer)).with_state(app.clone());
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

    let device_id = app.state::<SyncState>().saved.lock().expect("sync state lock").device_id.clone();
    #[cfg(not(target_os = "ios"))]
    let discovery = discover(app.clone(), device_id, port)?;
    #[cfg(target_os = "ios")]
    let discovery = crate::bonjour_ios::Discovery::start(app.clone(), device_id, device_name(), port)?;
    Ok(Running { _stop_server: stop_server, discovery })
}

async fn answer(State(app): State<AppHandle>, Json(message): Json<Message>) -> Json<Message> {
    let sync = app.state::<SyncState>();
    let reply = {
        let saved = sync.saved.lock().expect("sync state lock");
        Message { device: saved.device_id.clone(), entries: saved.newer_than(&message.entries) }
    };
    sync.take(&app, message.entries);
    sync.mark_synced(&app, &message.device);
    Json(reply)
}

async fn sync_with(app: &AppHandle, device: &str, address: SocketAddr) -> Result<(), String> {
    static CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();
    let client = CLIENT.get_or_init(|| reqwest::Client::builder().timeout(Duration::from_secs(10)).build().unwrap_or_default());
    let sync = app.state::<SyncState>();
    let request = {
        let saved = sync.saved.lock().expect("sync state lock");
        Message { device: saved.device_id.clone(), entries: saved.entries.clone() }
    };
    let response = client
        .post(format!("http://{address}/sync"))
        .header("content-type", "application/json")
        .body(serde_json::to_vec(&request).map_err(|error| error.to_string())?)
        .send()
        .await
        .and_then(|response| response.error_for_status())
        .map_err(|error| error.to_string())?;
    let reply: Message = serde_json::from_slice(&response.bytes().await.map_err(|error| error.to_string())?)
        .map_err(|error| error.to_string())?;
    sync.take(app, reply.entries);
    sync.mark_synced(app, device);
    Ok(())
}

fn sync_all(app: &AppHandle) {
    let peers: Vec<(String, SocketAddr)> =
        app.state::<SyncState>().peers.lock().expect("peers lock").iter().map(|(id, peer)| (id.clone(), peer.address)).collect();
    for (device, address) in peers {
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            if let Err(error) = sync_with(&app, &device, address).await {
                eprintln!("Couldn't sync with {address}: {error}");
            }
        });
    }
}

// announces this app on the network and syncs with every other one that shows up, until the daemon shuts down.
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

// the app's synced state, sent whenever it changes. a change is synced with every device found
#[tauri::command]
pub fn sync_record(app: AppHandle, sync: tauri::State<SyncState>, state: Map<String, Value>) {
    let mut saved = sync.saved.lock().expect("sync state lock");
    if !saved.record(state) {
        return;
    }
    sync.save(&saved);
    drop(saved);
    sync_all(&app);
}

#[tauri::command]
pub fn sync_now(app: AppHandle) {
    sync_all(&app);
}

#[tauri::command]
pub fn sync_peers(sync: tauri::State<SyncState>) -> Vec<Peer> {
    let mut peers: Vec<Peer> = sync.peers.lock().expect("peers lock").values().cloned().collect();
    peers.sort_by(|first, second| first.name.cmp(&second.name));
    peers
}
