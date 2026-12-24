//! Runs a UCI engine and passes its lines to and from the window.
use std::io::{BufRead, BufReader, Write};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use tauri::ipc::Channel;
use tauri::State;

#[derive(Default)]
pub struct Engine(Mutex<Option<(Child, ChildStdin)>>);

fn kill(slot: &mut Option<(Child, ChildStdin)>) {
    if let Some((mut child, _)) = slot.take() {
        let _ = child.kill();
        let _ = child.wait();
    }
}

#[tauri::command]
pub fn engine_start(engine: State<Engine>, path: String, on_line: Channel<String>) -> Result<(), String> {
    let mut slot = engine.0.lock().map_err(|e| e.to_string())?;
    kill(&mut slot);
    let mut command = Command::new(&path);
    command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // no console window
    }
    let mut child = command.spawn().map_err(|e| format!("Could not start the engine: {e}"))?;
    let (Some(stdin), Some(stdout)) = (child.stdin.take(), child.stdout.take()) else {
        return Err("Could not talk to the engine.".into());
    };
    thread::spawn(move || {
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if on_line.send(line).is_err() {
                return;
            }
        }
        let _ = on_line.send("exit".into());
    });
    *slot = Some((child, stdin));
    Ok(())
}

#[tauri::command]
pub fn engine_send(engine: State<Engine>, line: String) -> Result<(), String> {
    let mut slot = engine.0.lock().map_err(|e| e.to_string())?;
    let (_, stdin) = slot.as_mut().ok_or("The engine is not running.")?;
    writeln!(stdin, "{line}").map_err(|e| e.to_string())
}

#[tauri::command]
pub fn engine_stop(engine: State<Engine>) {
    if let Ok(mut slot) = engine.0.lock() {
        kill(&mut slot);
    }
}
