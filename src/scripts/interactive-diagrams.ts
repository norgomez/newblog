// Progressive-enhancement interactive diagrams.
// Each post figure marked `<figure class="diagram-live" data-diagram="…">`
// gets its static image or fallback text replaced with a live canvas widget.

type Colors = {
	ink: string;
	inkSecondary: string;
	inkFaint: string;
	rule: string;
	accent: string;
	mono: string;
};

function colors(): Colors {
	const s = getComputedStyle(document.documentElement);
	const v = (n: string) => s.getPropertyValue(n).trim();
	return {
		ink: v('--ink'),
		inkSecondary: v('--ink-secondary'),
		inkFaint: v('--ink-faint'),
		rule: v('--rule'),
		accent: v('--accent'),
		mono: v('--font-mono') || 'ui-monospace, monospace',
	};
}

function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	cls?: string
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	return node;
}

// Mount before measuring. Keep the original figure if canvas is unavailable.
function diagram(figure: HTMLElement, h: number, description: string) {
	const host = el('div', 'idiagram');
	const canvas = el('canvas');
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	canvas.setAttribute('role', 'img');
	canvas.setAttribute('aria-label', description);
	canvas.style.height = h + 'px';
	const controls = el('div', 'idiagram-controls');
	const readout = el('p', 'idiagram-readout');
	readout.setAttribute('role', 'status');
	host.append(canvas, controls, readout);
	const fallback = figure.querySelector('img, .idiagram-fallback');
	if (fallback) fallback.replaceWith(host);
	else figure.prepend(host);

	const cv = { ctx, w: 0, h };
	function observe(refresh: () => void) {
		function fit() {
			const w = canvas.clientWidth;
			const dpr = window.devicePixelRatio || 1;
			const pixels = Math.round(w * dpr);
			if (!w || (cv.w === w && canvas.width === pixels)) return;
			cv.w = w;
			canvas.width = pixels;
			canvas.height = Math.round(h * dpr);
			cv.ctx.setTransform(pixels / w, 0, 0, canvas.height / h, 0, 0);
			refresh();
		}
		fit();
		new ResizeObserver(fit).observe(canvas);
		window.addEventListener('resize', fit); // Pixel density can change between displays.
		new MutationObserver(refresh).observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-theme'],
		});
		document.fonts.ready.then(refresh);
	}
	return { cv, controls, readout, observe };
}

function slider(
	name: string,
	format: (v: number) => string,
	min: number,
	max: number,
	step: number,
	value: number,
	onInput: (v: number) => void
) {
	const row = el('label', 'idiagram-control');
	const lab = el('span', 'idiagram-label');
	const input = el('input');
	input.type = 'range';
	input.setAttribute('aria-label', name);
	input.min = String(min);
	input.max = String(max);
	input.step = String(step);
	input.value = String(value);
	function updateLabel() {
		const text = format(input.valueAsNumber);
		lab.textContent = name + ' ' + text;
		input.setAttribute('aria-valuetext', text);
	}
	updateLabel();
	input.addEventListener('input', () => {
		updateLabel();
		onInput(input.valueAsNumber);
	});
	row.append(lab, input);
	return row;
}

// ------------------------------------------------------------------
// PWM: duty-cycle → square wave + average voltage
// ------------------------------------------------------------------
function buildPwm(figure: HTMLElement) {
	const plot = diagram(
		figure,
		210,
		'Four cycles of a 5 V pulse train with the average voltage shown dashed.'
	);
	if (!plot) return;
	const { cv, controls, readout, observe } = plot;
	let duty = 0.6;

	function draw() {
		const c = colors();
		const { ctx, w, h } = cv;
		ctx.clearRect(0, 0, w, h);
		const left = 40;
		const right = w - 16;
		const span = right - left;
		const hi = 42;
		const lo = h - 26;
		const avgY = lo - duty * (lo - hi);
		const periods = 4;
		const pw = span / periods;

		// on-time fill
		ctx.fillStyle = c.accent;
		ctx.globalAlpha = 0.12;
		for (let p = 0; p < periods; p++) {
			const x0 = left + p * pw;
			ctx.fillRect(x0, hi, duty * pw, lo - hi);
		}
		ctx.globalAlpha = 1;

		// square wave
		ctx.strokeStyle = c.ink;
		ctx.lineWidth = 1.8;
		ctx.beginPath();
		if (duty <= 0) {
			ctx.moveTo(left, lo);
			ctx.lineTo(right, lo);
		} else if (duty >= 1) {
			ctx.moveTo(left, hi);
			ctx.lineTo(right, hi);
		} else {
			ctx.moveTo(left, hi);
			for (let p = 0; p < periods; p++) {
				const x0 = left + p * pw;
				const xOn = x0 + duty * pw;
				const x1 = x0 + pw;
				ctx.lineTo(xOn, hi);
				ctx.lineTo(xOn, lo);
				ctx.lineTo(x1, lo);
				if (p < periods - 1) ctx.lineTo(x1, hi);
			}
		}
		ctx.stroke();

		// average line
		ctx.strokeStyle = c.accent;
		ctx.lineWidth = 1.4;
		ctx.setLineDash([5, 4]);
		ctx.beginPath();
		ctx.moveTo(left, avgY);
		ctx.lineTo(right, avgY);
		ctx.stroke();
		ctx.setLineDash([]);

		// labels
		ctx.fillStyle = c.inkSecondary;
		ctx.font = '12px ' + c.mono;
		ctx.textAlign = 'right';
		ctx.fillText('5 V', left - 8, hi + 4);
		ctx.fillText('0 V', left - 8, lo + 4);
		// Keep the label outside the waveform, even at 0% and 100%.
		ctx.fillStyle = c.accent;
		ctx.fillText('Average ' + (5 * duty).toFixed(2) + ' V', right, 22);
	}

	function refresh() {
		draw();
		readout.textContent = `On for ${Math.round(duty * 100)}% of each cycle · ${(5 * duty).toFixed(2)} V average`;
	}

	const s = slider(
		'Duty cycle',
		(v) => `${v}%`,
		0,
		100,
		1,
		60,
		(v) => {
			duty = v / 100;
			refresh();
		}
	);
	controls.append(s);
	observe(refresh);
}

// ------------------------------------------------------------------
// Gear coverage: scrub road speed → the gearbox picks a gear
// ------------------------------------------------------------------
function buildGear(figure: HTMLElement) {
	const plot = diagram(
		figure,
		280,
		'Engine rpm against road speed for five gears. The selected gear has a highlighted line and dot.'
	);
	if (!plot) return;
	const { cv, controls, readout, observe } = plot;
	const ks = [325, 171, 108, 76, 54]; // rpm per km/h, gears 1..5
	const idle = 800;
	const redline = 6500;
	const maxSpeed = 120;
	let speed = 50;

	// Ride each gear up toward redline, then upshift — the lowest gear (steepest
	// line, highest rpm) that still keeps the engine under redline.
	function pickGear(sp: number): number {
		for (let i = 0; i < ks.length; i++) {
			const rpm = ks[i] * sp;
			if (rpm >= idle && rpm <= redline) return i;
		}
		return ks[0] * sp < idle ? 0 : ks.length - 1;
	}

	function draw() {
		const c = colors();
		const { ctx, w, h } = cv;
		ctx.clearRect(0, 0, w, h);
		ctx.font = '12px ' + c.mono;
		const left = Math.ceil(ctx.measureText('redline').width) + 18;
		const right = w - 26;
		const top = 38;
		const bot = h - 36;
		const X = (sp: number) => left + (sp / maxSpeed) * (right - left);
		const Y = (rpm: number) => bot - (rpm / redline) * (bot - top);
		const active = pickGear(speed);

		// axes
		ctx.strokeStyle = c.rule;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(left, top);
		ctx.lineTo(left, bot);
		ctx.lineTo(right, bot);
		ctx.stroke();

		// idle + redline guides
		ctx.setLineDash([4, 4]);
		ctx.strokeStyle = c.rule;
		for (const r of [idle, redline]) {
			ctx.beginPath();
			ctx.moveTo(left, Y(r));
			ctx.lineTo(right, Y(r));
			ctx.stroke();
		}
		ctx.setLineDash([]);
		ctx.fillStyle = c.inkSecondary;
		ctx.textAlign = 'right';
		ctx.fillText('redline', left - 8, Y(redline) + 4);
		ctx.fillText('idle', left - 8, Y(idle) + 4);

		// gear lines
		for (let i = 0; i < ks.length; i++) {
			const spAtRed = redline / ks[i];
			const xEnd = Math.min(spAtRed, maxSpeed);
			ctx.strokeStyle = i === active ? c.accent : c.inkFaint;
			ctx.lineWidth = i === active ? 2.4 : 1;
			ctx.globalAlpha = i === active ? 1 : 0.5;
			ctx.beginPath();
			ctx.moveTo(X(0), Y(0));
			ctx.lineTo(X(xEnd), Y(ks[i] * xEnd));
			ctx.stroke();
			ctx.globalAlpha = 1;
			// gear number at line end
			ctx.fillStyle = i === active ? c.accent : c.inkSecondary;
			ctx.textAlign = 'center';
			ctx.fillText(String(i + 1), X(xEnd), Y(ks[i] * xEnd) - 12);
		}

		// current speed marker
		const rpm = ks[active] * speed;
		ctx.strokeStyle = c.accent;
		ctx.lineWidth = 1;
		ctx.setLineDash([3, 3]);
		ctx.beginPath();
		ctx.moveTo(X(speed), bot);
		ctx.lineTo(X(speed), Y(rpm));
		ctx.stroke();
		ctx.setLineDash([]);
		ctx.fillStyle = c.accent;
		ctx.beginPath();
		ctx.arc(X(speed), Y(rpm), 4, 0, Math.PI * 2);
		ctx.fill();

		// axis labels
		ctx.fillStyle = c.inkSecondary;
		ctx.textAlign = 'center';
		const interval = w < 360 ? 60 : 30;
		for (let kmh = 0; kmh <= maxSpeed; kmh += interval) {
			ctx.fillText(String(kmh), X(kmh), h - 14);
		}
		ctx.textAlign = 'right';
		ctx.fillText('km/h', left - 8, h - 14);
		ctx.save();
		ctx.translate(24, (top + Y(idle)) / 2);
		ctx.rotate(-Math.PI / 2);
		ctx.textAlign = 'center';
		ctx.fillText('engine rpm', 0, 0);
		ctx.restore();
	}

	function refresh() {
		draw();
		const g = pickGear(speed);
		const rpm = Math.round(ks[g] * speed);
		readout.textContent = `Gear ${g + 1} · ${rpm.toLocaleString()} rpm at ${speed} km/h`;
	}

	const s = slider(
		'Road speed',
		(v) => `${v} km/h`,
		0,
		maxSpeed,
		1,
		50,
		(v) => {
			speed = v;
			refresh();
		}
	);
	controls.append(s);
	observe(refresh);
}

// ------------------------------------------------------------------
// PID: tune Kp/Ki/Kd and watch a plant chase a step setpoint
// ------------------------------------------------------------------
function buildPid(figure: HTMLElement) {
	const plot = diagram(
		figure,
		250,
		'Ten seconds of controller response under load. The dashed line marks the target of 1.'
	);
	if (!plot) return;
	const { cv, controls, readout, observe } = plot;
	let kp = 3,
		ki = 0.6,
		kd = 1.2;

	// simulate a load being held at a setpoint: mass with damping + a
	// constant load force the controller must overcome.
	function simulate() {
		const dt = 0.04;
		const steps = 250;
		const m = 1,
			b = 0.8,
			load = 0.4,
			sp = 1;
		let x = 0,
			v = 0,
			integ = 0,
			lastErr = sp;
		const ys = [x];
		for (let i = 0; i < steps; i++) {
			const err = sp - x;
			integ += err * dt;
			integ = Math.max(-20, Math.min(20, integ));
			const deriv = (err - lastErr) / dt;
			lastErr = err;
			let u = kp * err + ki * integ + kd * deriv;
			u = Math.max(-40, Math.min(40, u));
			const a = (u - b * v - load) / m;
			v += a * dt;
			x += v * dt;
			ys.push(x);
		}
		return ys;
	}

	function draw(ys: number[]) {
		const c = colors();
		const { ctx, w, h } = cv;
		ctx.clearRect(0, 0, w, h);
		ctx.font = '12px ' + c.mono;
		// Keep the scale stable for everyday tuning, but show runaway responses in full.
		const yMin = Math.min(-0.2, Math.floor(Math.min(...ys) * 10) / 10);
		const yMax = Math.max(1.7, Math.ceil(Math.max(...ys) * 10) / 10);
		const labelWidth = Math.max(
			ctx.measureText(String(yMin)).width,
			ctx.measureText(String(yMax)).width
		);
		const left = Math.ceil(labelWidth) + 16;
		const right = w - 26;
		const top = 46;
		const bot = h - 38;
		const X = (i: number) => left + (i / (ys.length - 1)) * (right - left);
		const Y = (val: number) =>
			bot - ((val - yMin) / (yMax - yMin)) * (bot - top);

		// Legend above the plot keeps a fast-rising response clear of the text.
		ctx.fillStyle = c.inkSecondary;
		ctx.textAlign = 'left';
		ctx.fillText(w < 240 ? 'Target' : 'Setpoint 1', 42, 23);
		ctx.textAlign = 'right';
		ctx.fillText('Response', w - 16, 23);
		ctx.strokeStyle = c.accent;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(w - 104, 19);
		ctx.lineTo(w - 82, 19);
		ctx.stroke();

		// setpoint
		ctx.strokeStyle = c.inkSecondary;
		ctx.lineWidth = 1.2;
		ctx.setLineDash([5, 4]);
		ctx.beginPath();
		ctx.moveTo(12, 19);
		ctx.lineTo(34, 19);
		ctx.moveTo(left, Y(1));
		ctx.lineTo(right, Y(1));
		ctx.stroke();
		ctx.setLineDash([]);
		ctx.fillText(String(yMax), left - 6, top + 4);
		ctx.fillText(String(yMin), left - 6, bot + 4);
		if (Y(1) - top > 16 && bot - Y(1) > 16) ctx.fillText('1', left - 6, Y(1) + 4);

		// zero baseline
		ctx.strokeStyle = c.rule;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(left, Y(0));
		ctx.lineTo(right, Y(0));
		ctx.stroke();
		if (bot - Y(0) > 16 && Y(0) - Y(1) > 16) ctx.fillText('0', left - 6, Y(0) + 4);

		// response
		ctx.strokeStyle = c.accent;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ys.forEach((val, i) => {
			const yy = Y(val);
			if (i === 0) ctx.moveTo(X(i), yy);
			else ctx.lineTo(X(i), yy);
		});
		ctx.stroke();

		ctx.textAlign = 'center';
		const interval = w < 360 ? 5 : 2;
		for (let t = 0; t <= 10; t += interval) {
			ctx.fillText(`${t} s`, X((t / 10) * (ys.length - 1)), h - 12);
		}
	}

	function refresh() {
		const ys = simulate();
		draw(ys);
		const final = ys[ys.length - 1];
		const peak = Math.max(...ys);
		const overshoot = Math.max(0, (peak - 1) * 100);
		const error = Math.abs(1 - final) * 100;
		const hint = ki === 0
			? 'Try increasing Ki to reduce persistent error.'
			: overshoot > 25 && kd < 5
				? 'Try increasing Kd to damp the response.'
				: '';
		readout.textContent = `Overshoot ${overshoot.toFixed(0)}% · Error after 10 s ${error.toFixed(1)}%. ${hint}`.trim();
	}

	const sp = slider('Kp', (v) => v.toFixed(1), 0, 10, 0.1, kp, (v) => {
		kp = v;
		refresh();
	});
	const si = slider('Ki', (v) => v.toFixed(2), 0, 3, 0.05, ki, (v) => {
		ki = v;
		refresh();
	});
	const sd = slider('Kd', (v) => v.toFixed(1), 0, 5, 0.1, kd, (v) => {
		kd = v;
		refresh();
	});
	controls.append(sp, si, sd);
	observe(refresh);
}

const builders: Record<string, (figure: HTMLElement) => void> = {
	pwm: buildPwm,
	gear: buildGear,
	pid: buildPid,
};

function hydrate() {
	const figures =
		document.querySelectorAll<HTMLElement>('figure.diagram-live');
	for (const fig of figures) {
		const kind = fig.dataset.diagram ?? '';
		const build = builders[kind];
		if (!build) continue;
		build(fig);
	}
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', hydrate);
} else {
	hydrate();
}
