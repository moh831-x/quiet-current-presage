const palettes = {
  lagoon: { sky: '#244f51', far: '#3b6b67', water: '#153f45', reed: '#76a18a', sun: '#e4b99a', light: '#eed4a3' },
  dawn: { sky: '#d5ae92', far: '#9da99a', water: '#5e8582', reed: '#294e46', sun: '#f4d6ae', light: '#f9d692' },
  moon: { sky: '#30374e', far: '#505875', water: '#252e43', reed: '#888eaa', sun: '#e5dfc2', light: '#e4c38d' }
};
export class Waterscape {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.palette = 'lagoon';
    this.target = 0.5; this.current = 0.5; this.state = { mode: 'practice', phase: 'stopped', sampleCount: 0 };
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.draw();
  }
  update(state) {
    this.state = state;
    if (state.mode === 'practice' || state.phase === 'live') this.target = state.value;
  }
  draw() {
    const { ctx: c } = this, w = 1600, h = 740, p = palettes[this.palette];
    this.current += (this.target - this.current) * (this.reduced ? 1 : 0.075);
    const tide = this.current, horizon = 342 + tide * 25;
    c.fillStyle = p.sky; c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(1140, 180, 10, 1140, 180, 310);
    glow.addColorStop(0, p.sun + '22'); glow.addColorStop(1, p.sky + '00'); c.fillStyle = glow; c.fillRect(0, 0, w, 420);
    c.fillStyle = p.sun; c.beginPath(); c.arc(1140, 180, 43, 0, Math.PI * 2); c.fill();
    c.fillStyle = p.far; c.beginPath(); c.moveTo(0, horizon);
    c.bezierCurveTo(230, 260, 300, 322, 450, 307); c.bezierCurveTo(650, 280, 720, 335, 900, 310);
    c.bezierCurveTo(1150, 280, 1310, 310, 1600, 260); c.lineTo(w, 440); c.lineTo(0, 440); c.closePath(); c.fill();
    c.fillStyle = p.water; c.fillRect(0, horizon, w, h - horizon);
    for (let i = 0; i < 20; i++) {
      const y = horizon + i * 19 + 3, spread = 100 + i * 10;
      c.strokeStyle = p.reed + (i % 3 === 0 ? '38' : '15'); c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= w; x += 22) c.lineTo(x, y + Math.sin(x / spread + tide * 4 + i) * (3 + tide * 8));
      c.stroke();
    }
    c.fillStyle = p.light + '1c';
    for (let i = 0; i < 12; i++) c.fillRect(1102 - i * 4 - tide * 10, horizon + 7 + i * 12, 80 + i * 9, 2);
    // Reeds bend only with input; no synthetic breathing oscillator runs here.
    for (const side of [0, 1]) for (let i = 0; i < 23; i++) {
      const x = side ? 1430 + i * 11 : 20 + i * 10, base = 700 - (i % 3) * 12;
      const height = 100 + (i * 47 % 145), bend = (tide - 0.5) * 70 + (side ? -30 : 20);
      c.strokeStyle = p.reed + (i % 3 ? '88' : 'bd'); c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, base); c.quadraticCurveTo(x + bend, base - height * .6, x + bend * 1.3, base - height); c.stroke();
    }
    // Three floating lights sit on the same relative movement field.
    for (let i = 0; i < 3; i++) {
      const x = 590 + i * 210 + (tide - .5) * (30 + i * 14), y = 492 + i * 35 + tide * (9 - i * 3);
      const radius = 18 + tide * 9;
      const halo = c.createRadialGradient(x, y - 17, 0, x, y - 17, 65);
      halo.addColorStop(0, p.light + '40'); halo.addColorStop(1, p.light + '00'); c.fillStyle = halo; c.fillRect(x - 70, y - 90, 140, 140);
      c.fillStyle = p.light; c.beginPath(); c.ellipse(x, y - 17, radius * .7, radius, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = p.reed; c.beginPath(); c.moveTo(x - 28, y + 5); c.quadraticCurveTo(x, y + 26, x + 28, y + 5); c.closePath(); c.fill();
      c.strokeStyle = p.light + '30'; c.beginPath(); c.ellipse(x, y + 29, 38 + tide * 8, 6, 0, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = '#f3eee2a6'; c.font = '15px Arial';
    const live = this.state.mode === 'live';
    c.fillText(live ? 'SMARTSPECTRA CAMERA INPUT' : 'PRACTICE CONTROLS · NO SENSOR EVIDENCE', 34, 40);
    c.textAlign = 'right';
    c.fillText(live ? `${this.state.phase.toUpperCase()} · ${this.state.sampleCount} accepted samples` : 'MOVE THE SLIDER TO EXPLORE', w - 34, 40);
    c.textAlign = 'left';
    if (this.recording) {
      c.fillStyle = '#102c2cd9'; c.fillRect(24, h - 95, 960, 60);
      c.fillStyle = '#f4e8ce'; c.font = '19px Arial'; c.fillText('Quiet Current / Presage SmartSpectra 3.5.0', 42, h - 69);
      c.font = '14px Arial'; c.fillText(`${live ? 'Camera session' : 'Session ended'} · ${this.state.phase} · ${this.state.sampleCount} accepted samples · no camera image or audio`, 42, h - 47);
    }
    requestAnimationFrame(() => this.draw());
  }
}
