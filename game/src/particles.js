// Emberwords — CSS particle bursts. Spawns small absolutely-positioned
// dots over the board, animates them with CSS, removes them after.
// No canvas, no libraries.
const COLORS = ["#ffb347", "#ff7b2f", "#ffd166", "#ff5a3c", "#fff3d6", "#ff9d00"];

export function burst(container, x, y, n, color) {
  if (!container) return;
  for (let i = 0; i < (n || 14); i++) {
    const s = document.createElement("span");
    s.className = "particle";
    const ang = Math.random() * Math.PI * 2;
    const dist = 24 + Math.random() * 56;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist - 18;
    const size = 4 + Math.random() * 7;
    s.style.left = x + "px";
    s.style.top = y + "px";
    s.style.width = size + "px";
    s.style.height = size + "px";
    s.style.background = color || COLORS[i % COLORS.length];
    s.style.setProperty("--dx", dx.toFixed(1) + "px");
    s.style.setProperty("--dy", dy.toFixed(1) + "px");
    container.appendChild(s);
    setTimeout(() => s.remove(), 750);
  }
}

// Floating "+120" score text that rises and fades.
export function floatText(container, x, y, text, cls) {
  if (!container) return;
  const s = document.createElement("span");
  s.className = "float-text " + (cls || "");
  s.textContent = text;
  s.style.left = x + "px";
  s.style.top = y + "px";
  container.appendChild(s);
  setTimeout(() => s.remove(), 1100);
}

// A ring that expands from a tile (ember ignition / explosion shockwave).
export function ring(container, x, y, big) {
  if (!container) return;
  const s = document.createElement("span");
  s.className = "ring" + (big ? " ring-big" : "");
  s.style.left = x + "px";
  s.style.top = y + "px";
  container.appendChild(s);
  setTimeout(() => s.remove(), 650);
}
