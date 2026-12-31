// Native ComfyUI WebSocket client that writes finished SaveImageWebsocket frames straight to
// AppData on disk instead of sending multi-megabyte byte arrays as JSON number[] across Tauri IPC.
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
use tokio::sync::oneshot;
use tokio_tungstenite::connect_async_with_config;
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use tokio_tungstenite::tungstenite::Message;
use uuid::Uuid;

#[derive(Default)]
pub struct ComfyWsState {
    next_id: AtomicU64,
    connections: Arc<Mutex<HashMap<u64, oneshot::Sender<()>>>>,
}

#[derive(Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum ComfyWsEvent {
    Text { data: String },
    SavedImage { path: String, extension: String },
    Preview { base64: String },
    Error { message: String },
    Closed,
}

// ComfyUI's binary frames start with a 4-byte event type:
// 1 (PREVIEW_IMAGE): 4-byte image type, then image bytes (offset 8)
// 4 (PREVIEW_IMAGE_WITH_METADATA): 4-byte JSON length + JSON, then image bytes
fn extract_image_slice(frame: &[u8]) -> Option<&[u8]> {
    if frame.len() < 8 {
        return None;
    }
    let event = u32::from_be_bytes([frame[0], frame[1], frame[2], frame[3]]);
    match event {
        1 => Some(&frame[8..]),
        4 => {
            let meta_len = u32::from_be_bytes([frame[4], frame[5], frame[6], frame[7]]) as usize;
            let start = 8usize.checked_add(meta_len)?;
            frame.get(start..)
        }
        _ => None,
    }
}

fn image_extension(bytes: &[u8]) -> &'static str {
    if bytes.len() >= 2 && bytes[0] == 0x89 && bytes[1] == 0x50 {
        "png"
    } else if bytes.len() >= 2 && bytes[0] == 0xff && bytes[1] == 0xd8 {
        "jpg"
    } else {
        "webp"
    }
}

fn safe_relative_dir(dir: &str) -> Result<PathBuf, String> {
    let rel = Path::new(dir);
    if rel.is_absolute() || rel.as_os_str().is_empty() {
        return Err("save_dir must be a non-empty relative path".into());
    }
    for component in rel.components() {
        if !matches!(component, Component::Normal(_)) {
            return Err("save_dir contains invalid path components".into());
        }
    }
    Ok(rel.to_path_buf())
}

#[tauri::command]
pub async fn comfy_ws_connect(
    app: AppHandle,
    state: State<'_, ComfyWsState>,
    url: String,
    output_nodes: Vec<String>,
    save_dir: String,
    send_previews: bool,
    on_event: Channel<ComfyWsEvent>,
) -> Result<u64, String> {
    let rel_dir = safe_relative_dir(&save_dir)?;
    let base_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join(&rel_dir);

    // Disable frame/message size caps so large uncompressed lossless PNGs never fail, and enable TCP_NODELAY
    let config = WebSocketConfig::default()
        .max_message_size(None)
        .max_frame_size(None);
    let (mut ws, _) = connect_async_with_config(&url, Some(config), true)
        .await
        .map_err(|error| error.to_string())?;

    let id = state.next_id.fetch_add(1, Ordering::Relaxed) + 1;
    let (shutdown_tx, mut shutdown_rx) = oneshot::channel::<()>();
    {
        let mut connections = state.connections.lock().map_err(|error| error.to_string())?;
        connections.insert(id, shutdown_tx);
    }

    let connections = Arc::clone(&state.connections);
    let output_nodes: HashSet<String> = output_nodes.into_iter().collect();
    let save_dir_norm = save_dir.replace('\\', "/").trim_end_matches('/').to_string();

    tauri::async_runtime::spawn(async move {
        let mut running_node: Option<String> = None;
        let mut dir_created = false;

        loop {
            tokio::select! {
                _ = &mut shutdown_rx => {
                    let _ = ws.close(None).await;
                    break;
                }
                next = ws.next() => {
                    match next {
                        Some(Ok(Message::Text(text))) => {
                            let text_str = text.as_str();
                            if let Ok(val) = serde_json::from_str::<serde_json::Value>(text_str) {
                                if val.get("type").and_then(|v| v.as_str()) == Some("executing") {
                                    running_node = val
                                        .get("data")
                                        .and_then(|d| d.get("node"))
                                        .and_then(|n| n.as_str())
                                        .map(str::to_owned);
                                }
                            }
                            let _ = on_event.send(ComfyWsEvent::Text { data: text_str.to_string() });
                        }
                        Some(Ok(Message::Binary(data))) => {
                            let Some(image_slice) = extract_image_slice(&data) else {
                                continue;
                            };
                            if running_node.as_deref().is_some_and(|node| output_nodes.contains(node)) {
                                let ext = image_extension(image_slice);
                                let filename = format!("{}.{ext}", Uuid::new_v4());
                                let full_dir = base_dir.clone();
                                let full_path = full_dir.join(&filename);
                                let bytes = image_slice.to_vec();
                                let need_mkdir = !dir_created;
                                let write_result = tauri::async_runtime::spawn_blocking(move || {
                                    if need_mkdir {
                                        std::fs::create_dir_all(&full_dir)?;
                                    }
                                    std::fs::write(&full_path, &bytes)
                                })
                                .await;
                                match write_result {
                                    Ok(Ok(())) => {
                                        dir_created = true;
                                        let _ = on_event.send(ComfyWsEvent::SavedImage {
                                            path: format!("{save_dir_norm}/{filename}"),
                                            extension: ext.to_string(),
                                        });
                                    }
                                    Ok(Err(error)) => {
                                        let _ = on_event.send(ComfyWsEvent::Error {
                                            message: format!("Failed to save image from ComfyUI: {error}"),
                                        });
                                    }
                                    Err(error) => {
                                        let _ = on_event.send(ComfyWsEvent::Error {
                                            message: format!("Failed to save image from ComfyUI: {error}"),
                                        });
                                    }
                                }
                            } else if send_previews {
                                let encoded = BASE64.encode(image_slice);
                                let _ = on_event.send(ComfyWsEvent::Preview { base64: encoded });
                            }
                        }
                        Some(Ok(Message::Ping(payload))) => {
                            let _ = ws.send(Message::Pong(payload)).await;
                        }
                        Some(Ok(Message::Pong(_))) | Some(Ok(Message::Frame(_))) => {}
                        Some(Ok(Message::Close(_))) | Some(Err(_)) | None => {
                            let _ = on_event.send(ComfyWsEvent::Closed);
                            break;
                        }
                    }
                }
            }
        }

        if let Ok(mut map) = connections.lock() {
            map.remove(&id);
        }
    });

    Ok(id)
}

#[tauri::command]
pub fn comfy_ws_disconnect(state: State<'_, ComfyWsState>, id: u64) {
    if let Ok(mut connections) = state.connections.lock() {
        if let Some(tx) = connections.remove(&id) {
            let _ = tx.send(());
        }
    }
}
