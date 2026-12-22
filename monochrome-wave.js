const VERTEX_SHADER = `
attribute vec2 a_uv;
uniform float u_time;
uniform float u_pointer_age;
uniform vec2 u_pointer;
uniform vec2 u_resolution;
uniform float u_scroll;
varying float v_light;
varying float v_coc;
varying float v_depth;

float surfaceHeight(vec2 uv) {
  float t = u_time;
  float waveA = sin(uv.x * 10.4 + uv.y * 4.2 + t * 0.42) * 0.34;
  float waveB = sin(uv.x * 5.3 - uv.y * 9.2 - t * 0.27) * 0.37;
  float waveC = sin(uv.x * 17.0 + uv.y * 13.0 + t * 0.16) * 0.15;
  vec2 foldCenter = vec2(0.62 + sin(t * 0.11) * 0.12, 0.53 + cos(t * 0.09) * 0.09);
  vec2 foldDelta = (uv - foldCenter) * vec2(1.0, 1.75);
  float fold = exp(-dot(foldDelta, foldDelta) * 20.0) * sin((uv.x + uv.y) * 11.0 + t * 0.22) * 0.56;
  vec2 wakeDelta = (uv - u_pointer) * vec2(1.2, 1.0);
  float wake = exp(-dot(wakeDelta, wakeDelta) * 72.0) * exp(-max(u_pointer_age, 0.0) * 1.05)
    * sin(u_pointer_age * 5.2 - dot(wakeDelta, wakeDelta) * 27.0) * 0.46;
  float distanceRise = pow(uv.y, 1.8) * 1.12;
  return waveA + waveB + waveC + fold + wake + distanceRise;
}

vec3 worldPoint(vec2 uv) {
  float height = surfaceHeight(uv);
  float x = (uv.x - 0.5) * 28.0;
  float z = 6.0 - uv.y * 39.0;
  return vec3(x, height, z);
}

void main() {
  vec3 world = worldPoint(a_uv);
  float delta = 0.0025;
  float dhdx = surfaceHeight(a_uv + vec2(delta, 0.0)) - surfaceHeight(a_uv - vec2(delta, 0.0));
  float dhdz = surfaceHeight(a_uv + vec2(0.0, delta)) - surfaceHeight(a_uv - vec2(0.0, delta));
  vec3 normal = normalize(vec3(-dhdx * 0.8, 1.0, dhdz * 1.7));
  vec3 lightDirection = normalize(vec3(-0.55, 0.88, 0.64));
  float diffuse = max(dot(normal, lightDirection), 0.0);
  float highlight = pow(diffuse, 4.0) * 1.72;
  float floorLight = 0.045 + max(normal.y, 0.0) * 0.025;

  vec3 camera = vec3(0.0, 4.7 - u_scroll * 2.0, 10.5 - u_scroll * 4.2);
  vec3 target = vec3(0.0, 0.15, -12.0);
  vec3 forward = normalize(target - camera);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);
  vec3 relative = world - camera;
  float depth = dot(relative, forward);
  float focalLength = 1.72;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  float projectedX = dot(relative, right) * focalLength / max(depth, 0.01);
  float projectedY = dot(relative, up) * focalLength / max(depth, 0.01);
  projectedX /= max(aspect, 0.25);

  gl_Position = vec4(projectedX, projectedY, clamp((depth - 1.0) / 42.0 - 1.0, -1.0, 1.0), 1.0);
  float focusDepth = 16.0 - u_scroll * 4.6;
  float coc = abs(depth - focusDepth) * 0.16;
  gl_PointSize = clamp((226.0 / max(depth, 3.0)) * (1.0 + coc * 0.9), 1.0, 26.0);

  float horizontalEdge = smoothstep(0.0, 0.075, a_uv.x) * (1.0 - smoothstep(0.925, 1.0, a_uv.x));
  float verticalEdge = smoothstep(0.0, 0.045, a_uv.y) * (1.0 - smoothstep(0.955, 1.0, a_uv.y));
  float nearFade = smoothstep(3.5, 6.0, depth);
  float farFade = 1.0 - smoothstep(32.0, 41.0, depth);
  float brightness = (highlight + floorLight) * horizontalEdge * verticalEdge * nearFade * farFade;

  v_light = clamp(brightness, 0.0, 0.86);
  v_coc = coc;
  v_depth = depth;
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying float v_light;
varying float v_coc;
varying float v_depth;
void main() {
  vec2 point = gl_PointCoord - vec2(0.5);
  float radius = length(point) * 2.0;
  float softness = mix(0.18, 0.43, clamp(v_coc / 2.2, 0.0, 1.0));
  float disc = 1.0 - smoothstep(1.0 - softness, 1.0, radius);
  float bokeh = 1.0 / (1.0 + 1.6 * v_coc * v_coc);
  float brightness = v_light * disc * bokeh;
  vec3 ink = vec3(0.88) * brightness;
  gl_FragColor = vec4(ink, brightness);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to create shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || "Shader compilation failed.";
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createProgram(gl) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) throw new Error("Unable to create WebGL program.");
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || "Program linking failed.";
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

function createGrid(gl, program, canvas, isMobile) {
  const columns = isMobile ? 230 : 460;
  const rows = isMobile ? 210 : 380;
  const values = new Float32Array(columns * rows * 2);
  let offset = 0;
  for (let row = 0; row < rows; row += 1) {
    const stagger = row % 2 === 1 ? 0.5 : 0;
    for (let column = 0; column < columns; column += 1) {
      values[offset++] = Math.min(1, (column + stagger) / (columns - 1));
      values[offset++] = row / (rows - 1);
    }
  }
  const buffer = gl.createBuffer();
  if (!buffer) throw new Error("Unable to create point grid.");
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, "a_uv");
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  canvas.dataset.pointCount = String(columns * rows);
  return { buffer, count: columns * rows };
}

export const MonochromeWave = {
  mount(root) {
    if (!root) return () => {};
    const canvas = root.querySelector(".mw__canvas");
    const fallback = root.querySelector(".mw__fallback");
    if (!canvas || !fallback) return () => {};

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "low-power" });
    if (!gl) {
      canvas.hidden = true;
      fallback.style.visibility = "visible";
      return () => {};
    }

    let program;
    let grid;
    let animationFrame = 0;
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let disposed = false;
    let stillDrawn = false;
    let pointer = [-2, -2];
    let lastPointerAt = -100;
    let scrollValue = 0;
    const startTime = performance.now();

    try {
      program = createProgram(gl);
    } catch {
      canvas.hidden = true;
      fallback.style.visibility = "visible";
      return () => {};
    }

    const uniform = {
      time: gl.getUniformLocation(program, "u_time"),
      pointerAge: gl.getUniformLocation(program, "u_pointer_age"),
      pointer: gl.getUniformLocation(program, "u_pointer"),
      resolution: gl.getUniformLocation(program, "u_resolution"),
      scroll: gl.getUniformLocation(program, "u_scroll")
    };

    function resize() {
      if (disposed) return;
      const rect = root.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.floor(rect.width));
      const cssHeight = Math.max(1, Math.floor(rect.height));
      const isMobile = cssWidth < 760;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      let width = Math.floor(cssWidth * dpr);
      let height = Math.floor(cssHeight * dpr);
      const pixelCount = width * height;
      if (pixelCount > 2200000) {
        const scale = Math.sqrt(2200000 / pixelCount);
        width = Math.max(1, Math.floor(width * scale));
        height = Math.max(1, Math.floor(height * scale));
      }
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      if (grid) gl.deleteBuffer(grid.buffer);
      grid = createGrid(gl, program, canvas, isMobile);
      gl.useProgram(program);
      gl.uniform2f(uniform.resolution, width, height);
      stillDrawn = false;
      if (reducedMotion) draw();
      else requestRender();
    }

    function draw() {
      if (disposed || !grid) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, grid.buffer);
      const location = gl.getAttribLocation(program, "a_uv");
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
      const now = performance.now();
      const elapsed = (now - startTime) / 1000;
      const pointerAge = lastPointerAt < 0 ? 5 : Math.min(8, (now - lastPointerAt) / 1000);
      gl.uniform1f(uniform.time, reducedMotion ? 0.8 : elapsed);
      gl.uniform1f(uniform.pointerAge, pointerAge);
      gl.uniform2f(uniform.pointer, pointer[0], pointer[1]);
      gl.uniform1f(uniform.scroll, scrollValue);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      gl.drawArrays(gl.POINTS, 0, grid.count);
      stillDrawn = true;
    }

    function requestRender() {
      if (disposed || reducedMotion || !isVisible || !isTabVisible || animationFrame) return;
      animationFrame = requestAnimationFrame(renderLoop);
    }

    function renderLoop() {
      animationFrame = 0;
      if (disposed || !isVisible || !isTabVisible) return;
      draw();
      requestRender();
    }

    function onPointerMove(event) {
      const rect = root.getBoundingClientRect();
      pointer = [
        Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width))),
        Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)))
      ];
      lastPointerAt = performance.now();
      requestRender();
    }

    function onScroll() {
      const rect = root.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (0 - rect.top) / Math.max(1, root.offsetHeight * 0.9)));
      scrollValue = progress;
      requestRender();
    }

    function onVisibilityChange() {
      isTabVisible = !document.hidden;
      if (!isTabVisible && animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      } else requestRender();
    }

    const observer = new IntersectionObserver((entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (!isVisible && animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      } else requestRender();
    }, { threshold: 0.02 });
    observer.observe(root);
    root.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    resize();
    onScroll();
    if (reducedMotion && !stillDrawn) draw();
    else requestRender();

    return () => {
      disposed = true;
      if (animationFrame) cancelAnimationFrame(animationFrame);
      observer.disconnect();
      root.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (grid) gl.deleteBuffer(grid.buffer);
      if (program) gl.deleteProgram(program);
    };
  }
};

if (typeof window !== "undefined") window.MonochromeWave = { mount: MonochromeWave.mount };
