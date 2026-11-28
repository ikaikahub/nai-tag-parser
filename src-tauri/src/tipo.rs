// TIPO prompt generation (KBlueLeaf's tag models) running locally through llama.cpp
use llama_cpp_2::context::params::LlamaContextParams;
use llama_cpp_2::llama_backend::LlamaBackend;
use llama_cpp_2::llama_batch::LlamaBatch;
use llama_cpp_2::model::params::LlamaModelParams;
use llama_cpp_2::model::LlamaModel;
use llama_cpp_2::sampling::LlamaSampler;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::num::NonZeroU32;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_http::reqwest;

const MAX_NEW_TOKENS: usize = 256;
const MAX_CANDIDATES: u32 = 16;
// the model goes on to write a whole second prompt after its answer
const STOP_TEXT: &str = "\ntarget:";
// llama.cpp picks a random seed per sampler for this value
const RANDOM_SEED: u32 = u32::MAX;

#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum TipoModel {
    #[serde(rename = "TIPO-200M-ft2")]
    Small,
    #[serde(rename = "TIPO-500M-ft")]
    Large,
}

impl TipoModel {
    fn name(self) -> &'static str {
        match self {
            Self::Small => "TIPO-200M-ft2",
            Self::Large => "TIPO-500M-ft",
        }
    }

    fn path(self, app: &AppHandle) -> Result<PathBuf, String> {
        let models = app.path().app_data_dir().map_err(|error| error.to_string())?.join("models");
        Ok(models.join(format!("{}-F16.gguf", self.name())))
    }
}

struct Llama {
    // declared before the backend so it is dropped first
    loaded: Option<(TipoModel, LlamaModel)>,
    backend: LlamaBackend,
}

// llama.cpp's backend can only be initialised once per process, so it starts on first use and stays
#[derive(Default)]
pub struct TipoState(Mutex<Option<Llama>>);

#[derive(Clone, Serialize)]
pub struct DownloadProgress {
    downloaded: u64,
    total: Option<u64>,
}

#[tauri::command]
pub fn tipo_model_downloaded(app: AppHandle, model: TipoModel) -> Result<bool, String> {
    Ok(model.path(&app)?.exists())
}

#[tauri::command]
pub async fn tipo_download_model(app: AppHandle, model: TipoModel, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    let path = model.path(&app)?;
    // written under another name first so a cancelled download never looks finished
    let partial_path = path.with_extension("gguf.part");
    fs::create_dir_all(path.parent().expect("model path has a folder")).map_err(|error| error.to_string())?;

    let url = format!("https://huggingface.co/KBlueLeaf/{0}/resolve/main/{0}-F16.gguf", model.name());
    let mut response = reqwest::get(url).await.and_then(|response| response.error_for_status()).map_err(|error| error.to_string())?;
    let total = response.content_length();
    let mut file = fs::File::create(&partial_path).map_err(|error| error.to_string())?;
    let mut downloaded = 0;
    let mut last_reported = 0;
    while let Some(chunk) = response.chunk().await.map_err(|error| error.to_string())? {
        file.write_all(&chunk).map_err(|error| error.to_string())?;
        downloaded += chunk.len() as u64;
        // every chunk would be thousands of messages, once per megabyte is plenty for a progress bar
        if downloaded - last_reported >= 1 << 20 {
            last_reported = downloaded;
            let _ = on_progress.send(DownloadProgress { downloaded, total });
        }
    }
    file.flush().map_err(|error| error.to_string())?;
    drop(file);
    fs::rename(&partial_path, &path).map_err(|error| error.to_string())?;
    let _ = on_progress.send(DownloadProgress { downloaded, total });
    Ok(())
}

// returns each candidate's raw text, which continues the prompt's tag list and may add lines like "characters: ..."
#[tauri::command]
pub async fn tipo_generate(app: AppHandle, model: TipoModel, prompt: String, count: u32, seed: Option<u32>) -> Result<Vec<String>, String> {
    let path = model.path(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let state: State<TipoState> = app.state();
        let mut llama = state.0.lock().map_err(|error| error.to_string())?;
        generate(&mut llama, model, path, &prompt, count.clamp(1, MAX_CANDIDATES), seed)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn generate(llama: &mut Option<Llama>, model: TipoModel, path: PathBuf, prompt: &str, count: u32, seed: Option<u32>) -> Result<Vec<String>, String> {
    if llama.is_none() {
        let mut backend = LlamaBackend::init().map_err(|error| error.to_string())?;
        backend.void_logs();
        *llama = Some(Llama { loaded: None, backend });
    }
    let llama = llama.as_mut().expect("initialised above");

    if llama.loaded.as_ref().map(|(loaded_model, _)| *loaded_model) != Some(model) {
        // free the other model first so both are never in memory together
        llama.loaded = None;
        // every layer goes on the GPU when the Vulkan backend finds one, otherwise llama.cpp keeps them on the CPU
        let params = LlamaModelParams::default().with_n_gpu_layers(1000);
        let loaded = LlamaModel::load_from_file(&llama.backend, path, &params).map_err(|error| error.to_string())?;
        llama.loaded = Some((model, loaded));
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

    // KGen's sampling settings, with llama-cpp-python's defaults for the penalty window and min_p
    let mut samplers: Vec<LlamaSampler> = (0..count)
        .map(|sequence| {
            LlamaSampler::chain_simple([
                LlamaSampler::penalties(vocab.n_tokens(), 64, 1.17, 0.0, 0.0),
                LlamaSampler::top_k(45),
                LlamaSampler::top_p(0.95, 1),
                LlamaSampler::min_p(0.05, 1),
                LlamaSampler::temp(0.5),
                LlamaSampler::dist(seed.map_or(RANDOM_SEED, |seed| seed.wrapping_add(sequence))),
            ])
        })
        .collect();

    let mut outputs: Vec<Vec<u8>> = vec![Vec::new(); sequence_count];
    // where each unfinished sequence's logits sit in the last decoded batch
    let mut logits_index: Vec<Option<i32>> = vec![Some(batch.n_tokens() - 1); sequence_count];
    let mut position = prompt_tokens.len() as i32;
    for _ in 0..MAX_NEW_TOKENS {
        batch.clear();
        for sequence in 0..sequence_count {
            let Some(index) = logits_index[sequence] else { continue };
            let token = samplers[sequence].sample(&context, index);
            outputs[sequence].extend(vocab.token_to_piece(token, false, None));
            let stopped = outputs[sequence].windows(STOP_TEXT.len()).any(|window| window == STOP_TEXT.as_bytes());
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
