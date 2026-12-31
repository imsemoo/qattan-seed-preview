/* The table with four seeds on it, one camera, and the archive field at the end.
   Distances on the table are in picture widths: each still is 1 wide and ASPECT tall, and seeds
   stand SPACING apart along the way the page reads: leftwards in Arabic, rightwards in English. */

const ASPECT = 1520 / 2688;
const SPACING = 1.06;
const ARCHIVE_COUNT = 3026;
const FILM_FRAMES = 54; // printed by source/pack.py
const PICTURES = ["almond-closed", "almond-open", "carob", "bean", "sunflower"];

const root = document.documentElement;
const FLOW = root.dir === "rtl" ? -1 : 1;
const journey = document.querySelector(".journey");
const canvas = document.querySelector(".table");
const chapters = [...document.querySelectorAll(".chapter")];
const seedLinks = [...document.querySelectorAll(".seed-nav a")];
const seedNav = document.querySelector(".seed-nav");

const TABLE_VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0., 1.); }`;

const TABLE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D film, closedAlmond, openAlmond, carob, bean, sunflower, tableColour;
uniform vec2 screen, centre, focus;
uniform float scale, textureWidth, opening, filmed, time, night, paper;
uniform vec4 lit;
out vec4 colour;

const float ASPECT = ${ASPECT};
const float SPACING = ${SPACING};
const float FLOW = ${FLOW}.;
const vec3 LAMP = vec3(1., .52, .24);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x), mix(hash(cell + vec2(0, 1)), hash(cell + 1.), f.x), f.y);
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y);
  vec2 spot = centre + (pixel - focus) / scale;
  float seed = clamp(round(spot.x * FLOW / SPACING), 0., 3.);
  vec2 uv = vec2(spot.x - FLOW * seed * SPACING + .5, spot.y / ASPECT);
  vec3 bare = texture(tableColour, vec2(.5, clamp(uv.y, .01, .99))).rgb;

  float level = max(0., log2(textureWidth / scale));
  vec3 picture;
  float glow = 0.;
  if (seed < .5) {
    // Sharp stills at both ends, the film in between. Until the film arrives, the stills dissolve.
    vec3 shut = textureLod(closedAlmond, uv, level).rgb, open = textureLod(openAlmond, uv, level).rgb;
    vec3 moving = mix(mix(shut, open, smoothstep(.35, .65, opening)), texture(film, uv).rgb, filmed);
    picture = mix(mix(shut, moving, smoothstep(0., .03, opening)), open, smoothstep(.96, 1., opening));
    // Before it opens, the light in the crack breathes.
    glow = (1. - smoothstep(0., .1, opening)) * smoothstep(.55, .95, picture.r) * (.18 + .18 * sin(time * 1.7));
  } else if (seed < 1.5) picture = textureLod(carob, uv, level).rgb;
  else if (seed < 2.5) picture = textureLod(bean, uv, level).rgb;
  else picture = textureLod(sunflower, uv, level).rgb;

  float warmth = smoothstep(.35, .95, picture.r - picture.b * .6);
  picture *= 1. + warmth * .07 * (noise(vec2(time * 1.3, seed * 7.)) - .5);
  picture += glow * LAMP;

  // The cloth fades out early; a stem or a tip that reaches the edge keeps going.
  float solid = smoothstep(.10, .30, max(picture.r - bare.r, picture.g - bare.g));
  vec2 rim = min(uv, 1. - uv);
  float fade = smoothstep(0., mix(.14, .012, solid), rim.x) * smoothstep(0., .1, uv.y) * smoothstep(0., .13, 1. - uv.y);
  float lamp = seed < .5 ? lit.x : seed < 1.5 ? lit.y : seed < 2.5 ? lit.z : lit.w;
  vec3 scene = bare + (picture - bare) * fade * mix(.13, 1., lamp);

  scene = mix(scene, vec3(.024, .043, .149), night);
  scene = mix(scene, vec3(.953, .949, .933), paper);
  colour = vec4(scene + (hash(gl_FragCoord.xy + fract(time)) - .5) / 128., 1.);
}`;

const SEEDS_VERTEX = `#version 300 es
in float index;
uniform vec2 screen, spiralCentre, pointer;
uniform vec4 seedX;
uniform float seedY, spiralRadius, bloom, sow, density, time;
out float turn, shade, away;
const float COUNT = ${ARCHIVE_COUNT}.;
float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
float ease(float t) { t = clamp(t, 0., 1.); return t * t * (3. - 2. * t); }

void main() {
  float order = index / COUNT, chance = hash(index);
  int origin = int(mod(index, 4.));
  vec2 start = vec2(seedX[origin], seedY) + (vec2(hash(index + 9.), hash(index + 5.)) - .5) * spiralRadius * vec2(.3, .1);

  // The sunflower's own arrangement: every seed 137.5 degrees on from the last.
  float angle = index * 2.399963 + time * .02;
  vec2 head = spiralCentre + sqrt(order) * spiralRadius * vec2(cos(angle), sin(angle));

  // A ploughed field running towards the reader.
  float rows = 34., row = floor(index / (COUNT / rows)), along = fract(index / (COUNT / rows));
  float near = (row + .5) / rows;
  vec2 field = vec2(.5 + (along - .5) * (1.05 + 1.3 * near), .50 + .56 * pow(near, 1.7));
  field.y += sin(field.x * 5. + 1.) * .012 * (1. + near);
  field = field * screen + (vec2(chance, hash(index + 3.)) - .5) * 5. * density;

  float risen = ease(bloom * 1.6 - order * .6);
  float sown = ease(sow * 1.7 - chance * .7);
  vec2 place = mix(start, head, risen);
  float lift = sin(sown * 3.14159) * screen.y * .10 * (.4 + chance);
  place = mix(place, field, sown) - vec2(0., lift);

  float close = exp(-pow(distance(place, pointer) / (56. * density), 2.)) * risen;
  place += normalize(place - pointer + .01) * close * 14. * density;

  float size = mix(3.2 + 5.5 * sqrt(order), 3. + 9. * near, sown) * clamp(screen.x / density / 1150., .52, 1.15);
  gl_PointSize = size * (1. + close) * density * risen;
  gl_Position = vec4(place / screen * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  turn = mix(angle + 1.5708, (chance - .5) * .9, sown);
  shade = chance;
  away = sown;
}`;

const SEEDS_FRAGMENT = `#version 300 es
precision highp float;
in float turn, shade, away;
out vec4 colour;
void main() {
  vec2 p = (gl_PointCoord - .5) * 2.;
  p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
  float width = .62 * (1. - .35 * p.y);
  float edge = length(vec2(p.x / width, p.y)) - .92;
  float cover = 1. - smoothstep(-fwidth(edge), fwidth(edge), edge);
  vec3 pale = mix(vec3(.86, .80, .70), vec3(1., .93, .80), shade);
  vec3 seed = mix(pale, vec3(.22, .16, .15), away);
  if (shade > .82) seed = vec3(1., .33, .25);
  colour = vec4(seed, 1.) * cover;
}`;

function buildProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

async function loadPicture(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/* Camera shots. Each: seed, u and v = the point of the still to look at (fractions of the picture),
   zoom = how many screen widths the picture fills, y = where that point sits on screen (0 top, 1 bottom).
   `at` is measured in screens from the start of the chapter. */
const WIDE_SHOTS = {
  opening: [
    { at: 0, seed: 0, u: .80, v: .60, zoom: 1, y: .56 },
    { at: .5, seed: 0, u: .76, v: .60, zoom: 1.08, y: .56 },
  ],
  almond: [
    { at: .1, seed: 0, u: .5, v: .66, zoom: .92, y: .70 },
    { at: .85, seed: 0, u: .5, v: .66, zoom: .95, y: .70 },
    { at: 1.6, seed: 0, u: .605, v: .62, zoom: 2.3, y: .5 },
    { at: 1.8, seed: 0, u: .605, v: .62, zoom: 2.4, y: .5 },
  ],
  carob: [
    { at: .2, seed: 1, u: .5, v: .73, zoom: .9, y: .70 },
    { at: .85, seed: 1, u: .5, v: .73, zoom: .92, y: .70 },
    { at: 1.4, seed: 1, u: .69, v: .72, zoom: 2.5, y: .52 },
    { at: 1.85, seed: 1, u: .37, v: .71, zoom: 2.5, y: .52 },
  ],
  bean: [
    { at: .2, seed: 2, u: .5, v: .70, zoom: .9, y: .70 },
    { at: .85, seed: 2, u: .5, v: .70, zoom: .92, y: .70 },
    { at: 1.4, seed: 2, u: .54, v: .68, zoom: 2.2, y: .52 },
    { at: 1.85, seed: 2, u: .36, v: .68, zoom: 2.2, y: .52 },
  ],
  sunflower: [
    { at: .2, seed: 3, u: .5, v: .66, zoom: .86, y: .70 },
    { at: .85, seed: 3, u: .5, v: .66, zoom: .88, y: .70 },
    { at: 1.6, seed: 3, u: .59, v: .66, zoom: 2.2, y: .5 },
    { at: 1.8, seed: 3, u: .59, v: .66, zoom: 2.3, y: .5 },
  ],
  archive: [{ at: .45, seed: 1.5, u: .5, v: .66, zoom: .215, y: .55 }, { at: .75, seed: 1.5, u: .5, v: .66, zoom: .205, y: .55 }],
};
const TALL_SHOTS = {
  opening: [
    { at: 0, seed: 0, u: .61, v: .60, zoom: 1.75, y: .68 },
    { at: .5, seed: 0, u: .61, v: .60, zoom: 1.85, y: .68 },
  ],
  almond: [
    { at: .1, seed: 0, u: .48, v: .64, zoom: 1.18, y: .70 },
    { at: .85, seed: 0, u: .48, v: .64, zoom: 1.22, y: .70 },
    { at: 1.6, seed: 0, u: .605, v: .62, zoom: 3.1, y: .5 },
    { at: 1.8, seed: 0, u: .605, v: .62, zoom: 3.2, y: .5 },
  ],
  carob: [
    { at: .2, seed: 1, u: .74, v: .73, zoom: 2, y: .70 },
    { at: .85, seed: 1, u: .60, v: .73, zoom: 2.1, y: .70 },
    { at: 1.4, seed: 1, u: .69, v: .72, zoom: 3.6, y: .52 },
    { at: 1.85, seed: 1, u: .37, v: .71, zoom: 3.6, y: .52 },
  ],
  bean: [
    { at: .2, seed: 2, u: .72, v: .70, zoom: 1.9, y: .70 },
    { at: .85, seed: 2, u: .56, v: .70, zoom: 2, y: .70 },
    { at: 1.4, seed: 2, u: .54, v: .68, zoom: 3.4, y: .52 },
    { at: 1.85, seed: 2, u: .34, v: .68, zoom: 3.4, y: .52 },
  ],
  sunflower: [
    { at: .2, seed: 3, u: .5, v: .66, zoom: 1.2, y: .70 },
    { at: .85, seed: 3, u: .5, v: .66, zoom: 1.24, y: .70 },
    { at: 1.6, seed: 3, u: .59, v: .66, zoom: 3, y: .5 },
    { at: 1.8, seed: 3, u: .59, v: .66, zoom: 3.1, y: .5 },
  ],
  archive: [{ at: .45, seed: 1.5, u: .5, v: .66, zoom: .235, y: .6 }, { at: .75, seed: 1.5, u: .5, v: .66, zoom: .225, y: .6 }],
};

/* The shots above are framed for Arabic. In English the words stand on the left and the camera
   moves rightwards, so these chapters look at other points of the same pictures. */
const LTR_POINTS = {
  wide: { opening: [.41, .45], carob: [.5, .5, .37, .69], bean: [.5, .5, .36, .54] },
  tall: { carob: [.28, .42, .37, .69], bean: [.32, .46, .36, .54] },
};

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const ramp = (from, to, t) => { const p = clamp01((t - from) / (to - from)); return p * p * (3 - 2 * p); };
const mix = (a, b, t) => a + (b - a) * t;

let width, height, density, tall, short, start, starts, shots;

function measure() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  tall = width <= height * .85;
  short = !tall && height <= 480;
  density = Math.min(devicePixelRatio, 1.75);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  start = journey.getBoundingClientRect().top + scrollY;
  // Chapter starts and shots, in screens from the start of the journey
  starts = {};
  shots = [];
  const set = tall ? TALL_SHOTS : WIDE_SHOTS;
  const points = FLOW === 1 ? LTR_POINTS[tall ? "tall" : "wide"] : {};
  for (const chapter of chapters) {
    const name = chapter.dataset.chapter;
    starts[name] = chapter.offsetTop / height;
    for (const [i, shot] of set[name].entries()) {
      // A short, wide window needs a smaller seed so the words above it stay clear.
      // On a short phone the closed almond moves down and shrinks, clear of the first words.
      const low = tall && name === "opening" ? clamp01((760 - height) / 120) : 0;
      const beside = short && shot.zoom < 1.2 && name !== "archive";
      const zoom = shot.zoom * (tall ? 1 : Math.min(1, (height / width) / .56) ** .8) * (beside ? .72 : 1) * (1 - low * .12);
      shots.push({ at: starts[name] + shot.at, x: FLOW * shot.seed * SPACING + (points[name]?.[i] ?? shot.u) - .5, y: shot.v * ASPECT, zoom: Math.log(zoom), screenX: beside ? .5 + FLOW * .19 : .5, screenY: beside ? .6 : shot.y + low * .09 });
    }
  }
}

function cameraAt(position) {
  let next = shots.findIndex((shot) => shot.at > position);
  if (next === -1) next = shots.length;
  const a = shots[Math.max(0, next - 1)], b = shots[Math.min(shots.length - 1, next)];
  const t = a === b ? 0 : ramp(a.at, b.at, position);
  // A long move along the table lifts the camera a little on the way.
  const lift = Math.sin(t * Math.PI) * Math.min(.5, Math.abs(b.x - a.x) * .35);
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), zoom: Math.exp(mix(a.zoom, b.zoom, t) - lift), screenX: mix(a.screenX, b.screenX, t), screenY: mix(a.screenY, b.screenY, t) };
}

function updateWords(position) {
  for (const chapter of chapters) {
    const name = chapter.dataset.chapter;
    const local = position - starts[name];
    const words = chapter.querySelector(".words");
    const shown = name === "opening" ? 1 - ramp(.25, .6, local)
      : name === "archive" ? ramp(1, 1.4, local) * (1 - ramp(2.15, 2.45, local))
        : ramp(0, .25, local) * (1 - ramp(.95, 1.2, local));
    words.style.setProperty("--shown", shown.toFixed(3));
    words.classList.toggle("gone", shown === 0);
  }
  const current = Math.max(-1, ...seedLinks.map((link, i) => (position >= starts[link.hash.slice(1)] - .1 ? i : -1)));
  seedLinks.forEach((link, i) => (i === current ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current")));
  seedNav.classList.toggle("off", position > starts.archive + .2);
}

/* The opening film as single pictures, so it can run with the scroll in both directions.
   Files stay compressed in memory; only the few around the current pose are decoded. */
function openFilm(gl, unit, size) {
  const files = [], poses = new Map();
  let shown = -1;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);

  const load = async (index) => {
    const answer = await fetch(`assets/film/${String(index + 1).padStart(2, "0")}${size}.webp?v=1`);
    if (answer.ok) files[index] = await answer.blob();
  };
  // Every fourth pose first, so an early scroll already has the whole movement.
  const order = [0, 2, 1, 3].flatMap((from) => Array.from({ length: Math.ceil((FILM_FRAMES - from) / 4) }, (_, i) => from + i * 4));
  // A pose that fails gets one more try at the end; after that its neighbours stand in for it.
  const retried = new Set();
  const work = async () => {
    while (order.length) {
      const index = order.shift();
      await load(index).catch(() => { if (!retried.has(index)) order.push(index); retried.add(index); });
    }
  };
  for (let i = 0; i < 4; i++) work();

  const nearest = (index, has) => {
    for (let step = 0; step < FILM_FRAMES; step++) {
      if (has(index - step)) return index - step;
      if (has(index + step)) return index + step;
    }
    return -1;
  };
  return {
    show(opening) {
      const wanted = Math.round(opening * (FILM_FRAMES - 1));
      for (const [index, pose] of poses) if (Math.abs(index - wanted) > 6) { poses.delete(index); pose.bitmap?.close(); pose.dropped = true; }
      for (const offset of [0, 1, -1, 2, -2, 3, 4]) {
        const index = nearest(Math.min(FILM_FRAMES - 1, Math.max(0, wanted + offset)), (i) => files[i]);
        if (index < 0 || poses.has(index) || Math.abs(index - wanted) > 6) continue;
        const pose = {};
        poses.set(index, pose);
        createImageBitmap(files[index]).then((bitmap) => (pose.dropped ? bitmap.close() : (pose.bitmap = bitmap)), () => {});
      }
      const ready = nearest(wanted, (i) => poses.get(i)?.bitmap);
      if (ready >= 0 && ready !== shown) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, poses.get(ready).bitmap);
        shown = ready;
      }
      return shown >= 0;
    },
  };
}

async function begin() {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 is not available");
  const table = buildProgram(gl, TABLE_VERTEX, TABLE_FRAGMENT);
  const field = buildProgram(gl, SEEDS_VERTEX, SEEDS_FRAGMENT);

  const size = Math.max(screen.width, screen.height) * devicePixelRatio > 1500 && innerWidth > 700 ? "" : "-small";
  const blank = new Uint8Array([4, 8, 32, 255]);
  const textures = [...PICTURES, "table"].map((_, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return unit;
  });
  const fill = async (unit, url, mipmaps) => {
    const image = await loadPicture(url);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (!mipmaps) return;
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  };
  const picture = (unit) => fill(unit, `assets/seeds/${PICTURES[unit]}${size}.webp?v=1`, true);
  await Promise.all([picture(0), fill(5, "assets/seeds/table.png?v=1", false)]);
  // The rest arrive in reading order while the first seed is already on screen.
  (async () => { for (const unit of [1, 2, 3, 4]) await picture(unit); })().catch(showStills);

  const film = openFilm(gl, 6, size);

  const indices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, indices);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: ARCHIVE_COUNT }, (_, i) => i), gl.STATIC_DRAW);
  const seedsArray = gl.createVertexArray(), emptyArray = gl.createVertexArray();
  gl.bindVertexArray(seedsArray);
  const location = gl.getAttribLocation(field.program, "index");
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 1, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  gl.useProgram(table.program);
  ["closedAlmond", "openAlmond", "carob", "bean", "sunflower", "tableColour"].forEach((name, i) => gl.uniform1i(table.uniforms[name], textures[i]));
  gl.uniform1i(table.uniforms.film, 6);
  gl.uniform1f(table.uniforms.textureWidth, size ? 1792 : 2688);

  measure();
  addEventListener("resize", () => {
    // A phone's address bar fires this mid-scroll without changing the canvas.
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    measure();
    position = target();
  });
  document.fonts.ready.then(measure);

  const target = () => Math.max(0, (scrollY - start) / height);
  let position = target(), last = performance.now();
  const pointer = { x: -9999, y: -9999 }, drift = { x: 0, y: 0 };
  addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") { pointer.x = event.clientX; pointer.y = event.clientY; } });
  document.addEventListener("pointerleave", () => { pointer.x = pointer.y = -9999; });

  function draw(now) {
    if (!root.classList.contains("live")) return;
    requestAnimationFrame(draw);
    const elapsed = Math.min(.1, (now - last) / 1000);
    last = now;
    const goal = target();
    // Jumps from the menu cut close to their goal instead of flying past every seed.
    if (Math.abs(goal - position) > 3) position = goal - Math.sign(goal - position) * .8;
    position += (goal - position) * (1 - Math.exp(-elapsed * 9));
    if (goal * height > journey.offsetHeight) return;
    updateWords(position);

    const camera = cameraAt(position);
    const time = now / 1000, inside = pointer.x > -999;
    drift.x += ((inside ? pointer.x / width - .5 : 0) - drift.x) * .05;
    drift.y += ((inside ? pointer.y / height - .5 : 0) - drift.y) * .05;
    const scale = camera.zoom * width * density;
    const centre = [camera.x + drift.x * .025, camera.y + drift.y * .015];
    const focus = [canvas.width * camera.screenX, canvas.height * camera.screenY];

    const archive = position - starts.archive;
    // Each seed lights up as the camera arrives and rests when it leaves. All four return for the last look.
    const together = ramp(-.1, .4, archive);
    const lamp = (name, next) => Math.max(together, ramp(-.35, .25, position - starts[name]) * (1 - ramp(-.3, .15, position - starts[next])));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(table.program);
    gl.bindVertexArray(emptyArray);
    gl.uniform2f(table.uniforms.screen, canvas.width, canvas.height);
    gl.uniform2fv(table.uniforms.centre, centre);
    gl.uniform2fv(table.uniforms.focus, focus);
    gl.uniform1f(table.uniforms.scale, scale);
    gl.uniform1f(table.uniforms.time, time % 1000);
    const opening = clamp01((position - .45) / (starts.almond - .4));
    gl.uniform1f(table.uniforms.opening, opening);
    gl.uniform1f(table.uniforms.filmed, position < starts.carob && film.show(opening) ? 1 : 0);
    gl.uniform4f(table.uniforms.lit, Math.max(together, 1 - ramp(-.3, .15, position - starts.carob)), lamp("carob", "bean"), lamp("bean", "sunflower"), lamp("sunflower", "archive"));
    gl.uniform1f(table.uniforms.night, ramp(.7, 1.1, archive));
    gl.uniform1f(table.uniforms.paper, ramp(2.3, 2.75, archive));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (archive < .6) return;
    const seedAt = (seed) => focus[0] + (FLOW * seed * SPACING - centre[0]) * scale;
    gl.enable(gl.BLEND);
    gl.useProgram(field.program);
    gl.bindVertexArray(seedsArray);
    const { uniforms } = field;
    gl.uniform2f(uniforms.screen, canvas.width, canvas.height);
    gl.uniform4f(uniforms.seedX, seedAt(0), seedAt(1), seedAt(2), seedAt(3));
    gl.uniform1f(uniforms.seedY, focus[1]);
    // The flower stands across from the words; on a phone the flower goes underneath.
    gl.uniform2f(uniforms.spiralCentre, canvas.width * (tall ? .5 : .5 + FLOW * .21), canvas.height * (tall ? .73 : .52));
    gl.uniform1f(uniforms.spiralRadius, tall ? Math.min(canvas.width * .44, canvas.height * .245) : Math.min(canvas.width * .25, canvas.height * .43));
    gl.uniform2f(uniforms.pointer, pointer.x * density, pointer.y * density);
    gl.uniform1f(uniforms.bloom, clamp01((archive - .65) / .8));
    gl.uniform1f(uniforms.sow, clamp01((archive - 2.05) / .8));
    gl.uniform1f(uniforms.density, density);
    gl.uniform1f(uniforms.time, time % 1000);
    gl.drawArrays(gl.POINTS, 0, ARCHIVE_COUNT);
  }
  requestAnimationFrame(draw);
  canvas.addEventListener("webglcontextlost", showStills);
}

function showStills(reason) {
  console.warn("Journey shown as still pictures:", reason);
  root.classList.remove("live");
}

if (root.classList.contains("live")) begin().catch(showStills);
