use std::ffi::OsString;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

const BACKUPS: u8 = 3;

fn check(path: &Path) -> Result<(), String> {
    match path.extension() {
        Some(ext) if ext.eq_ignore_ascii_case("pgn") => Ok(()),
        _ => Err("Only .pgn files can be used.".into()),
    }
}

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut name = OsString::from(path.as_os_str());
    name.push(suffix);
    PathBuf::from(name)
}

#[tauri::command]
pub fn read_pgn(path: PathBuf) -> Result<String, String> {
    check(&path)?;
    fs::read_to_string(&path).map_err(|e| format!("Could not read the file: {e}"))
}

#[tauri::command]
pub fn save_pgn(path: PathBuf, content: String, backup: bool) -> Result<(), String> {
    check(&path)?;
    write(&path, &content, backup).map_err(|e| format!("Could not save the file: {e}"))
}

/// Keeps the last few versions, then replaces the file in one step.
fn write(path: &Path, content: &str, backup: bool) -> std::io::Result<()> {
    if backup && path.exists() && fs::read(path)? != content.as_bytes() {
        for n in (1..BACKUPS).rev() {
            let from = with_suffix(path, &format!(".{n}.bak"));
            if from.exists() {
                fs::rename(&from, with_suffix(path, &format!(".{}.bak", n + 1)))?;
            }
        }
        fs::copy(path, with_suffix(path, ".1.bak"))?;
    }
    let temp = with_suffix(path, ".tmp");
    let mut file = fs::File::create(&temp)?;
    file.write_all(content.as_bytes())?;
    file.sync_all()?;
    drop(file);
    fs::rename(&temp, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_and_rotates_backups() {
        let dir = std::env::temp_dir().join(format!("chesstree-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("a.pgn");
        for text in ["1", "2", "3", "4", "5", "5"] {
            save_pgn(path.clone(), text.into(), true).unwrap();
        }
        save_pgn(path.clone(), "5".into(), false).unwrap();
        assert_eq!(read_pgn(path.clone()).unwrap(), "5");
        for (n, text) in [(1, "4"), (2, "3"), (3, "2")] {
            assert_eq!(fs::read_to_string(with_suffix(&path, &format!(".{n}.bak"))).unwrap(), text);
        }
        assert!(!with_suffix(&path, ".4.bak").exists());
        assert!(save_pgn(dir.join("a.txt"), "x".into(), true).is_err());
        fs::remove_dir_all(&dir).unwrap();
    }
}
