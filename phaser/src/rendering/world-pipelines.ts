import Phaser from 'phaser';

// These layers fill the whole viewport. They have no tint or per-vertex
// alpha, so don't run the sprite texture selector for every output pixel.
const fragment = `
precision mediump float;
uniform sampler2D uMainSampler;
varying vec2 outTexCoord;
`;

export class BackdropPipeline extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
  constructor(game: Phaser.Game) {
    super({game, fragShader: fragment + `
      void main() {
        gl_FragColor = texture2D(uMainSampler, outTexCoord);
      }
    `});
  }
}

// The original vignette is black with variable alpha. Compositing it over
// a lit world is equivalent to multiplying by light * (1 - vignette.a).
// Keep both native resolutions and sample them in a single blended pass.
export class LightPipeline extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
  constructor(game: Phaser.Game) {
    super({game, fragShader: fragment + `
      uniform sampler2D uVignette;
      void main() {
        vec3 light = texture2D(uMainSampler, outTexCoord).rgb;
        float shadow = texture2D(uVignette, outTexCoord).a;
        gl_FragColor = vec4(light * (1.0 - shadow), 1.0);
      }
    `});
  }
  onBind() {
    this.set1i('uVignette', 1);
    this.bindTexture(this.game.textures.getFrame('vignette').glTexture, 1);
    this.gl.activeTexture(this.gl.TEXTURE0);
  }
}
