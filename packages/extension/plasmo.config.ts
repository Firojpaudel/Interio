/**
 * Plasmo configuration
 * @see https://docs.plasmo.com/framework/customization
*/
export default {
  manifest: {
    permissions: ["storage", "sidePanel"],
    host_permissions: ["http://127.0.0.1:8000/*", "ws://127.0.0.1:8000/*"],
    side_panel: {
      default_path: "sidepanel.html"
    }
  }
}