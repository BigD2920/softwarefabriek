// One-shot local RAM usage, exclusively from the operating system.
// No IDs, device inventory, permission requests, filesystem writes or network.
#[cfg(any(target_os = "android", test))]
fn ratio_used(total: u64, available: u64) -> Option<u8> {
    if total == 0 || available > total { return None; }
    Some(((u128::from(total - available) * 100) / u128::from(total)) as u8)
}

#[cfg(any(target_os = "android", test))]
fn parse_meminfo(raw: &str) -> Option<u8> {
    let (mut total, mut available) = (None, None);
    for line in raw.lines() {
        let Some((key, value)) = line.split_once(':') else { continue; };
        let slot = match key { "MemTotal" => &mut total, "MemAvailable" => &mut available, _ => continue };
        if slot.is_some() { return None; }
        let mut fields = value.split_whitespace();
        let number = fields.next()?.parse::<u64>().ok()?;
        if fields.next()? != "kB" || fields.next().is_some() { return None; }
        *slot = Some(number);
    }
    ratio_used(total?, available?)
}

#[cfg(target_os = "windows")]
fn observe() -> Option<u8> {
    // Win32 MEMORYSTATUSEX layout from sysinfoapi.h; no external binary or dependency.
    #[repr(C)]
    struct MemoryStatus {
        length: u32, memory_load: u32, total_phys: u64, avail_phys: u64,
        total_page_file: u64, avail_page_file: u64, total_virtual: u64,
        avail_virtual: u64, avail_extended_virtual: u64,
    }
    #[link(name = "kernel32")]
    extern "system" { fn GlobalMemoryStatusEx(buffer: *mut MemoryStatus) -> i32; }
    let mut status = MemoryStatus {
        length: std::mem::size_of::<MemoryStatus>() as u32, memory_load: 0,
        total_phys: 0, avail_phys: 0, total_page_file: 0, avail_page_file: 0,
        total_virtual: 0, avail_virtual: 0, avail_extended_virtual: 0,
    };
    // Valid writable full-sized buffer, initialized length, result checked.
    if unsafe { GlobalMemoryStatusEx(&mut status) } == 0 || status.total_phys == 0
        || status.avail_phys > status.total_phys || status.memory_load > 100 { return None; }
    Some(status.memory_load as u8)
}

#[cfg(target_os = "android")]
fn observe() -> Option<u8> {
    use std::{fs::File, io::Read};
    // Fixed kernel file; enforce size cap. Denied/missing fields remain unknown.
    let mut raw = String::new();
    File::open("/proc/meminfo").ok()?.take(8193).read_to_string(&mut raw).ok()?;
    if raw.len() > 8192 { return None; }
    parse_meminfo(&raw)
}

#[cfg(not(any(target_os = "windows", target_os = "android")))]
fn observe() -> Option<u8> { None }

#[tauri::command]
pub fn read_local_ram_usage() -> Option<u8> { observe() }

#[cfg(test)]
mod tests {
    use super::*;
    #[cfg(target_os = "windows")]
    #[test]
    fn actual_windows_runner_memory_query() {
        assert!(observe().is_some_and(|percent| percent <= 100));
    }

    #[test]
    fn bounded_percentage() {
        assert_eq!(parse_meminfo("MemTotal: 4000 kB\nMemAvailable: 1000 kB\n"), Some(75));
        assert_eq!(ratio_used(u64::MAX, 0), Some(100));
        assert_eq!(ratio_used(100, 100), Some(0));
        for raw in ["MemTotal: 0 kB\nMemAvailable: 0 kB", "MemTotal: 1 kB\nMemAvailable: 2 kB",
            "MemTotal: 4000 kB\nMemFree: 1000 kB", "MemTotal: 4000 kB\nMemTotal: 4000 kB\nMemAvailable: 1000 kB",
            "MemTotal: 4 MB\nMemAvailable: 1 kB"] {
            assert_eq!(parse_meminfo(raw), None);
        }
    }
}
