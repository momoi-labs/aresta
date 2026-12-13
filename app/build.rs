use cxx_qt_build::{CxxQtBuilder, QmlModule};
use std::fmt::Write;
use std::path::PathBuf;
use std::process::Command;

fn main() {
    let out = PathBuf::from(std::env::var("OUT_DIR").unwrap()).join("shaders");
    println!("cargo::rerun-if-changed=../plugins/animations/shaders");
    println!("cargo::rerun-if-changed=../scripts/build-shaders.sh");
    println!("cargo::rerun-if-changed=../plugins/animations/TransitionEffect.qml");
    let status = Command::new("bash")
        .arg("../scripts/build-shaders.sh")
        .arg(&out)
        .status()
        .expect("could not run scripts/build-shaders.sh");
    assert!(status.success(), "scripts/build-shaders.sh failed");
    let effect = std::fs::canonicalize("../plugins/animations/TransitionEffect.qml")
        .expect("could not find plugins/animations/TransitionEffect.qml");
    let mut qrc = format!(
        "<RCC>\n  <qresource prefix=\"/qt/qml/Aresta/qml\">\n    <file alias=\"TransitionEffect.qml\">{}</file>\n",
        escape(&effect)
    );
    for name in ["lock.svg", "AuthorizationFrame.qml", "Squircle.qml"] {
        let path = format!("../plugins/polkit/{name}");
        println!("cargo::rerun-if-changed={path}");
        let asset = std::fs::canonicalize(path).expect("missing authorization preview asset");
        writeln!(qrc, "    <file alias=\"{name}\">{}</file>", escape(&asset)).unwrap();
    }
    println!("cargo::rerun-if-changed=../plugins/bar/Quake.js");
    let quake = std::fs::canonicalize("../plugins/bar/Quake.js").expect("missing Quake.js");
    writeln!(
        qrc,
        "    <file alias=\"Quake.js\">{}</file>",
        escape(&quake)
    )
    .unwrap();
    let mut shaders: Vec<PathBuf> = std::fs::read_dir("../plugins/animations/shaders")
        .expect("could not read plugins/animations/shaders")
        .map(|entry| entry.unwrap().path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "frag")
        })
        .collect();
    shaders.sort();
    for shader in shaders {
        let file = format!("{}.qsb", shader.file_name().unwrap().to_string_lossy());
        let path = out.join(&file);
        writeln!(
            qrc,
            "    <file alias=\"shaders/{file}\">{}</file>",
            escape(&path)
        )
        .unwrap();
    }
    qrc.push_str("  </qresource>\n</RCC>\n");
    let qrc_path = out.join("shaders.qrc");
    if std::fs::read_to_string(&qrc_path).ok().as_deref() != Some(qrc.as_str()) {
        std::fs::write(&qrc_path, qrc).expect("could not write shaders.qrc");
    }

    CxxQtBuilder::new_qml_module(QmlModule::new("Aresta").qml_files([
        "qml/Main.qml",
        "qml/Theme.qml",
        "qml/SettingRow.qml",
        "qml/MacToggle.qml",
        "qml/MacSlider.qml",
        "qml/MacStepper.qml",
        "qml/MacSelect.qml",
        "qml/ShortcutKeys.qml",
        "qml/SectionIcon.qml",
        "qml/ThemeTile.qml",
        "qml/MacSegmented.qml",
        "qml/ThemePicker.qml",
        "qml/AppPicker.qml",
        "qml/RoundedImage.qml",
        "qml/FrostedBackdrop.qml",
        "qml/AppearancePreview.qml",
        "qml/AnimationPreview.qml",
        "qml/AuthorizationPreview.qml",
        "qml/QuakePreview.qml",
        "qml/WindowFrame.qml",
        "qml/DoctorPage.qml",
    ]))
    .qt_module("Quick")
    .qrc(&qrc_path)
    .files(["src/backend.rs", "src/shadow.rs"])
    .build();
}

fn escape(path: &std::path::Path) -> String {
    path.display()
        .to_string()
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}
