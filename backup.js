const defaultSettings = {
  version: "2.2.0", summon_hotkey: "Ctrl+Shift+V", capture_hotkey: "",
  enhanced_hotkey: false, always_on_top: true, output_delay: 200,
  main_window_width: 360, main_window_height: 500, main_window_x: 300, main_window_y: 100,
  settings_window_width: 620, settings_window_height: 576, settings_window_x: 661, settings_window_y: 100,
  add_phrase_window_x: 661, add_phrase_window_y: 100, edit_phrase_window_x: 661, edit_phrase_window_y: 100,
  default_item_height: 40, phrase_item_padding_horizontal: 16, phrase_item_padding_vertical: 12,
  scroll_step: 10, group_panel_delay: 1500, select_first_on_group_switch: true,
  group_panel_always_visible: false, group_panel_hover_switch: false,
  scroll_safe_area: 60, group_panel_safe_area: 50, badge_top_left: false,
  badge_key_passthrough_when_pinned: true, enter_key_passthrough_when_pinned: true,
  arrow_key_passthrough_when_pinned: true, badge_key_ctrl_when_pinned: false,
  enter_key_ctrl_when_pinned: false, arrow_key_ctrl_when_pinned: false,
  auto_start: false, run_as_admin: false, pinned: true, check_updates_on_startup: true,
  ignored_version: "", tooltip_delay: 0, search_on_summon: false, stop_output_on_window_switch: true
};

async function makeBackup(groups) {
  const data = {
    format_version: "2.0.0",
    quicksay_version: defaultSettings.version,
    exported_at: new Date().toISOString(),
    settings: defaultSettings,
    groups
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  if (bytes.length > 49_000_000) throw new Error("备份超过 64 MiB，请缩短短语后重试。");
  if (!crypto.subtle) throw new Error("请通过 HTTPS 打开官网后再导出。");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 12288) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 12288))));
  }
  return [
    "------------------- QUICKSAY BACKUP BEGIN -------------------",
    "- EXPORTED AT:       " + data.exported_at,
    "- FORMAT VERSION:    " + data.format_version,
    "- QUICKSAY VERSION:  " + data.quicksay_version,
    "- SHA256:            " + hex,
    "----------------------------------------------------------------",
    chunks.join("").match(/.{1,64}/g).join("\n"),
    "-------------------- QUICKSAY BACKUP END --------------------"
  ].join("\n");
}
