#include <dom>

// A vertex has a position and a colour; the shader turns the triangle by `angle`.
const char *vertexSource =
    "attribute vec2 position;\n"
    "attribute vec3 colour;\n"
    "uniform float angle;\n"
    "varying vec3 shade;\n"
    "void main() {\n"
    "  mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));\n"
    "  gl_Position = vec4(turn * position, 0.0, 1.0);\n"
    "  shade = colour;\n"
    "}\n";

const char *fragmentSource =
    "precision mediump float;\n"
    "varying vec3 shade;\n"
    "void main() { gl_FragColor = vec4(shade, 1.0); }\n";

dom::WebGLRenderingContext *gl;
dom::WebGLUniformLocation *angle;
int frames = 0;

dom::WebGLShader *compile(int type, const char *source) {
  dom::WebGLShader *shader = gl->createShader(type);
  gl->shaderSource(shader, source);
  gl->compileShader(shader);
  if (!gl->getShaderParameter(shader, dom::gl::COMPILE_STATUS).to_bool()) {
    dom::console()->log(gl->getShaderInfoLog(shader));
  }
  return shader;
}

void draw(double milliseconds) {
  gl->clear(dom::gl::COLOR_BUFFER_BIT);
  gl->uniform1f(angle, milliseconds / 1000);
  gl->drawArrays(dom::gl::TRIANGLES, 0, 3);
  if (frames++ == 0) {
    dom::console()->log("first frame drawn");
  }
  dom::window()->requestAnimationFrame(draw);
}

int main() {
  dom::Element *element = dom::document()->getElementById("scene");
  dom::HTMLCanvasElement *canvas =
      static_cast<dom::HTMLCanvasElement *>(static_cast<es5::Element *>(element));
  gl = canvas->getWebGL();
  if (!gl) {
    dom::console()->log("WebGL is not available");
    return 1;
  }

  dom::WebGLProgram *program = gl->createProgram();
  gl->attachShader(program, compile(dom::gl::VERTEX_SHADER, vertexSource));
  gl->attachShader(program, compile(dom::gl::FRAGMENT_SHADER, fragmentSource));
  gl->linkProgram(program);
  gl->useProgram(program);

  // x, y, red, green, blue of the three corners.
  const double corners[] = {
       0.0,  0.8,  1, 0, 0,
      -0.7, -0.4,  0, 1, 0,
       0.7, -0.4,  0, 0, 1,
  };
  js::array<double> vertices;
  for (double value : corners) {
    vertices.push_back(value);
  }
  gl->bindBuffer(dom::gl::ARRAY_BUFFER, gl->createBuffer());
  gl->bufferData(dom::gl::ARRAY_BUFFER, new dom::Float32Array(vertices), dom::gl::STATIC_DRAW);

  // The stride and the offsets are in bytes: a float takes 4.
  int position = gl->getAttribLocation(program, "position");
  gl->enableVertexAttribArray(position);
  gl->vertexAttribPointer(position, 2, dom::gl::FLOAT, false, 20, 0);
  int colour = gl->getAttribLocation(program, "colour");
  gl->enableVertexAttribArray(colour);
  gl->vertexAttribPointer(colour, 3, dom::gl::FLOAT, false, 20, 8);

  angle = gl->getUniformLocation(program, "angle");
  gl->clearColor(0.1, 0.1, 0.15, 1);
  dom::window()->requestAnimationFrame(draw);
}
