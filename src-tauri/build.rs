use std::path::PathBuf;

fn main() {
    copy_directml();
    tauri_build::build()
}

// the image taggers run on the GPU through DirectML on Windows, which needs the DirectML.dll that comes with ort's
// ONNX Runtime build, Windows' own copy is too old. ort copies it next to the built app, and from there it's put
// where tauri.windows.conf.json bundles it. ort-sys is a build dependency so it has run by the time this does
fn copy_directml() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    // OUT_DIR is under target/<profile>/build/... (hash folder depth varies across Cargo versions)
    let out_dir = PathBuf::from(std::env::var("OUT_DIR").expect("cargo sets OUT_DIR"));
    let profile_dir = out_dir
        .ancestors()
        .find(|dir| dir.file_name().is_some_and(|name| name == "build"))
        .and_then(|dir| dir.parent())
        .expect("OUT_DIR is inside target/<profile>/build");
    let source = profile_dir.join("DirectML.dll");
    let destination = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").expect("cargo sets CARGO_MANIFEST_DIR")).join("directml").join("DirectML.dll");
    println!("cargo:rerun-if-changed={}", source.display());
    std::fs::create_dir_all(destination.parent().expect("has a folder")).expect("can make the directml folder");
    std::fs::copy(&source, &destination).unwrap_or_else(|error| panic!("couldn't copy {} for the Windows bundle: {error}", source.display()));
}
