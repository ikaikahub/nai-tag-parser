// TIPO prompt generation (KBlueLeaf's tag models) running locally through llama.cpp
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use llama_cpp_2::context::params::LlamaContextParams;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use llama_cpp_2::llama_backend::LlamaBackend;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use llama_cpp_2::llama_batch::LlamaBatch;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use llama_cpp_2::model::params::LlamaModelParams;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use llama_cpp_2::model::LlamaModel;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use llama_cpp_2::sampling::LlamaSampler;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use std::num::NonZeroU32;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(all(feature = "llama", not(target_os = "ios")))]
use std::sync::Mutex;
use std::sync::OnceLock;
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_http::reqwest;

#[cfg(all(feature = "llama", not(target_os = "ios")))]
const MAX_NEW_TOKENS: usize = 256;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
const MAX_CANDIDATES: u32 = 16;
#[cfg(all(feature = "llama", not(target_os = "ios")))]
// the model goes on to write a whole second prompt after its answer
const STOP_TEXT: &str = "\ntarget:";
#[cfg(all(feature = "llama", not(target_os = "ios")))]
// llama.cpp picks a random seed per sampler for this value
const RANDOM_SEED: u32 = u32::MAX;

// TIPO v2.1 in two sizes, both from the tipo-models release of this app's repo so the app always gets the files it
// was tested with. 8-bit is KBlueLeaf's own file, 4-bit is quantized from his full precision one and runs about 1.5×
// as fast on a phone's CPU for slightly rougher output
#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum TipoFile {
    #[serde(rename = "q8_0")]
    Q8,
    #[serde(rename = "q4_0")]
    Q4,
}

impl TipoFile {
    fn name(self) -> &'static str {
        match self {
            Self::Q8 => "TIPO-v2.1-1B-A200M-Q8_0.gguf",
            Self::Q4 => "TIPO-v2.1-1B-A200M-Q4_0.gguf",
        }
    }

    fn url(self) -> String {
        format!("https://github.com/ikaikahub/nai-tag-parser/releases/download/tipo-models/{}", self.name())
    }

    fn path(self, app: &AppHandle) -> Result<PathBuf, String> {
        Ok(app.path().app_data_dir().map_err(|error| error.to_string())?.join("models").join(self.name()))
    }
}

// set by tipo_cancel and checked between tokens, the generation itself holds the model's lock the whole time
#[derive(Default)]
pub struct TipoCancel(AtomicBool);

#[cfg(all(feature = "llama", not(target_os = "ios")))]
pub const CANCELLED: &str = "cancelled";

#[cfg(all(feature = "llama", not(target_os = "ios")))]
struct Llama {
    // declared before the backend so it is dropped first
    loaded: Option<(TipoFile, LlamaModel)>,
    backend: LlamaBackend,
}

// llama.cpp's backend can only be initialised once per process, so it starts on first use and stays
#[cfg(all(feature = "llama", not(target_os = "ios")))]
#[derive(Default)]
pub struct TipoState(Mutex<Option<Llama>>);

#[cfg(not(all(feature = "llama", not(target_os = "ios"))))]
#[derive(Default)]
pub struct TipoState;

#[derive(Clone, Serialize)]
pub struct DownloadProgress {
    pub downloaded: u64,
    pub total: Option<u64>,
}

static DOWNLOAD_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn download_client() -> Result<&'static reqwest::Client, String> {
    if let Some(client) = DOWNLOAD_CLIENT.get() {
        return Ok(client);
    }
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| error.to_string())?;
    Ok(DOWNLOAD_CLIENT.get_or_init(|| client))
}

// a model file saved under another name until it's complete, so a cancelled download never looks finished. the
// report is about once a megabyte and once at the end, every chunk would be thousands of messages
pub async fn download_file(url: &str, path: &Path, mut report: impl FnMut(u64, Option<u64>)) -> Result<(), String> {
    let mut partial_name = path.file_name().expect("model path has a file name").to_os_string();
    partial_name.push(".part");
    let partial_path = path.with_file_name(partial_name);
    fs::create_dir_all(path.parent().expect("model path has a folder")).map_err(|error| error.to_string())?;

    let result: Result<u64, String> = async {
        let mut response = download_client()?
            .get(url)
            .send()
            .await
            .and_then(|response| response.error_for_status())
            .map_err(|error| error.to_string())?;
        let total = response.content_length();
        let mut output = fs::File::create(&partial_path).map_err(|error| error.to_string())?;
        let mut downloaded = 0;
        let mut last_reported = 0;
        while let Some(chunk) = response.chunk().await.map_err(|error| error.to_string())? {
            output.write_all(&chunk).map_err(|error| error.to_string())?;
            downloaded += chunk.len() as u64;
            if downloaded - last_reported >= 1 << 20 {
                last_reported = downloaded;
                report(downloaded, total);
            }
        }
        output.flush().map_err(|error| error.to_string())?;
        drop(output);
        fs::rename(&partial_path, path).map_err(|error| error.to_string())?;
        report(downloaded, total);
        Ok(downloaded)
    }
    .await;

    if result.is_err() {
        let _ = fs::remove_file(&partial_path);
    }
    result.map(|_| ())
}

#[tauri::command]
pub fn tipo_model_downloaded(app: AppHandle, file: TipoFile) -> Result<bool, String> {
    Ok(file.path(&app)?.exists())
}

#[tauri::command]
pub async fn tipo_download_model(app: AppHandle, file: TipoFile, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    download_file(&file.url(), &file.path(&app)?, |downloaded, total| {
        let _ = on_progress.send(DownloadProgress { downloaded, total });
    })
    .await
}

// a file that's loaded is unloaded first, so it isn't in use
#[tauri::command]
pub async fn tipo_delete_model(app: AppHandle, file: TipoFile) -> Result<(), String> {
    let path = file.path(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(all(feature = "llama", not(target_os = "ios")))]
        if let Some(llama) = app.state::<TipoState>().0.lock().map_err(|error| error.to_string())?.as_mut() {
            if llama.loaded.as_ref().is_some_and(|(loaded_file, _)| *loaded_file == file) {
                llama.loaded = None;
            }
        }
        #[cfg(not(all(feature = "llama", not(target_os = "ios"))))]
        let _ = app;
        fs::remove_file(path).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn tipo_cancel(cancel: State<TipoCancel>) {
    cancel.0.store(true, Ordering::Relaxed);
}

// returns each candidate's raw text, which continues the prompt's tag list and may add lines like "characters: ...".
// a cancel ends it with the error CANCELLED
#[cfg(all(feature = "llama", not(target_os = "ios")))]
#[tauri::command]
pub async fn tipo_generate(app: AppHandle, file: TipoFile, prompt: String, count: u32, seed: Option<u32>) -> Result<Vec<String>, String> {
    let path = file.path(&app)?;
    app.state::<TipoCancel>().0.store(false, Ordering::Relaxed);
    tauri::async_runtime::spawn_blocking(move || {
        let state: State<TipoState> = app.state();
        let cancel: State<TipoCancel> = app.state();
        let mut llama = state.0.lock().map_err(|error| error.to_string())?;
        generate(&mut llama, file, path, &prompt, count.clamp(1, MAX_CANDIDATES), seed, &cancel.0)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(not(all(feature = "llama", not(target_os = "ios"))))]
#[tauri::command]
pub async fn tipo_generate() -> Result<Vec<String>, String> {
    #[cfg(target_os = "ios")]
    return Err("TIPO isn't available on iPad".into());
    #[cfg(not(target_os = "ios"))]
    Err("TIPO is disabled in this build (built without the `llama` feature)".into())
}

#[cfg(all(feature = "llama", not(target_os = "ios")))]
fn generate(
    llama: &mut Option<Llama>,
    file: TipoFile,
    path: PathBuf,
    prompt: &str,
    count: u32,
    seed: Option<u32>,
    cancel: &AtomicBool,
) -> Result<Vec<String>, String> {
    if llama.is_none() {
        let mut backend = LlamaBackend::init().map_err(|error| error.to_string())?;
        backend.void_logs();
        *llama = Some(Llama { loaded: None, backend });
    }
    let llama = llama.as_mut().expect("initialised above");

    if llama.loaded.as_ref().map(|(loaded_file, _)| *loaded_file) != Some(file) {
        // free the other size first so both are never in memory together
        llama.loaded = None;
        // every layer goes on the GPU when the Vulkan backend finds one, otherwise llama.cpp keeps them on the CPU
        let params = LlamaModelParams::default().with_n_gpu_layers(1000);
        let loaded = LlamaModel::load_from_file(&llama.backend, path, &params).map_err(|error| error.to_string())?;
        llama.loaded = Some((file, loaded));
    }
    let (_, loaded) = llama.loaded.as_ref().expect("loaded above");
    let vocab = loaded.vocab();

    // parse_special so markers like <|long|> become the model's own tokens
    let prompt_tokens = vocab.tokenize(prompt.as_bytes(), true, true);
    let sequence_count = count as usize;
    // one cache for every sequence, so the shared prompt is stored once and each sequence only adds its new tokens
    let context_params = LlamaContextParams::default()
        .with_n_ctx(NonZeroU32::new((prompt_tokens.len() + sequence_count * MAX_NEW_TOKENS) as u32))
        .with_n_seq_max(count)
        .with_kv_unified(true);
    let mut context = loaded.new_context(&llama.backend, context_params).map_err(|error| error.to_string())?;

    // the prompt is read once and shared by every sequence, then they all generate side by side in one batch
    let all_sequences: Vec<i32> = (0..count as i32).collect();
    let mut batch = LlamaBatch::new(prompt_tokens.len().max(sequence_count), count as i32);
    for (position, token) in prompt_tokens.iter().enumerate() {
        let is_last = position == prompt_tokens.len() - 1;
        batch.add(*token, position as i32, &all_sequences, is_last).map_err(|error| error.to_string())?;
    }
    context.decode(&mut batch).map_err(|error| error.to_string())?;

    // the model card's sampling settings
    let mut samplers: Vec<LlamaSampler> = (0..count)
        .map(|sequence| {
            let seed = seed.map_or(RANDOM_SEED, |seed| seed.wrapping_add(sequence));
            LlamaSampler::chain_simple([LlamaSampler::min_p(0.1, 1), LlamaSampler::temp(1.0), LlamaSampler::dist(seed)])
        })
        .collect();

    let mut outputs: Vec<Vec<u8>> = vec![Vec::new(); sequence_count];
    // where each unfinished sequence's logits sit in the last decoded batch
    let mut logits_index: Vec<Option<i32>> = vec![Some(batch.n_tokens() - 1); sequence_count];
    let mut position = prompt_tokens.len() as i32;
    for _ in 0..MAX_NEW_TOKENS {
        if cancel.load(Ordering::Relaxed) {
            return Err(CANCELLED.to_string());
        }
        batch.clear();
        for sequence in 0..sequence_count {
            let Some(index) = logits_index[sequence] else { continue };
            let token = samplers[sequence].sample(&context, index);
            outputs[sequence].extend(vocab.token_to_piece(token, false, None));
            let tail_start = outputs[sequence].len().saturating_sub(STOP_TEXT.len() + 32);
            let stopped = outputs[sequence][tail_start..].windows(STOP_TEXT.len()).any(|window| window == STOP_TEXT.as_bytes());
            if vocab.is_eog(token) || stopped {
                logits_index[sequence] = None;
                continue;
            }
            batch.add(token, position, &[sequence as i32], true).map_err(|error| error.to_string())?;
            logits_index[sequence] = Some(batch.n_tokens() - 1);
        }
        if batch.n_tokens() == 0 {
            break;
        }
        // unfinished sequences started together, so they always share the same position
        position += 1;
        context.decode(&mut batch).map_err(|error| error.to_string())?;
    }

    Ok(outputs
        .into_iter()
        .map(|output| {
            let text = String::from_utf8_lossy(&output);
            text.split(STOP_TEXT).next().unwrap_or_default().to_string()
        })
        .collect())
}


