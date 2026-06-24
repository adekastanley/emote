import * as THREE from 'three';
import { shaderMaterial } from '@react-three/drei';

const vertexShader = `
  uniform float time;
  uniform float smile;
  uniform float sadAngry;
  
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vNoise;

  // GLSL 3D Simplex Noise
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) { 
    const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
    const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy) );
    vec3 x0 = v - i + dot(i, C.xxx) ;
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min( g.xyz, l.zxy );
    vec3 i2 = max( g.xyz, l.zxy );
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i); 
    vec4 p = permute( permute( permute( 
              i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
            + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
    float n_ = 0.142857142857;
    vec3  ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_ );
    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4( x.xy, y.xy );
    vec4 b1 = vec4( x.zw, y.zw );
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
    vec3 p0 = vec3(a0.xy,h.x);
    vec3 p1 = vec3(a0.zw,h.y);
    vec3 p2 = vec3(a1.xy,h.z);
    vec3 p3 = vec3(a1.zw,h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );
  }

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    
    // Normal: calm and smooth
    // Smile: soft mild movements, but more range (higher amplitude, lower frequency)
    // Sad/Angry: chaotic (high frequency, sharp amplitude)
    
    float neutral = clamp(1.0 - smile - sadAngry, 0.0, 1.0);
    
    // Speed (frequency of change)
    float noiseSpeed = time * (0.2 * neutral + 0.1 * smile + 1.5 * sadAngry);
    
    // Scale (how dense the bumps are)
    float noiseScale = 1.0 * neutral + 0.5 * smile + 3.0 * sadAngry;
    
    float n = snoise(position * noiseScale + vec3(0.0, noiseSpeed, noiseSpeed * 0.5));
    vNoise = n;
    
    // Amplitude (how far the bumps push out)
    float amplitude = 0.2 * neutral + 0.6 * smile + 0.4 * sadAngry;
    
    float displacement = n * amplitude;
    vec3 newPosition = position + normal * displacement;
    
    vec4 mvPosition = modelViewMatrix * vec4(newPosition, 1.0);
    vViewPosition = -mvPosition.xyz;
    
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  uniform float time;
  uniform float smile;
  uniform float sadAngry;
  
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vNoise;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    
    float fresnel = dot(viewDir, normal);
    fresnel = clamp(1.0 - fresnel, 0.0, 1.0);
    fresnel = pow(fresnel, 2.5);
    
    float neutral = clamp(1.0 - smile - sadAngry, 0.0, 1.0);
    
    // Colors
    // Normal: Calmer colors (soft blues, mint greens, gentle purples)
    vec3 colorNormalBase = mix(vec3(0.2, 0.4, 0.6), vec3(0.1, 0.6, 0.5), vNoise * 0.5 + 0.5);
    vec3 colorNormalEdge = vec3(0.4, 0.7, 0.9);

    // Smile: Light colors (soft warm whites, peach, pale yellow)
    vec3 colorSmileBase = mix(vec3(0.9, 0.8, 0.7), vec3(1.0, 0.9, 0.9), vNoise * 0.5 + 0.5);
    vec3 colorSmileEdge = vec3(1.0, 1.0, 0.8);

    // Sad/Angry: Dark, blackish colors, chaotic deep reds or dark violet
    vec3 colorSadBase = mix(vec3(0.05, 0.0, 0.05), vec3(0.15, 0.0, 0.0), vNoise * 0.5 + 0.5);
    vec3 colorSadEdge = vec3(0.3, 0.0, 0.1);
    
    // Blend bases based on emotion
    vec3 baseColor = colorNormalBase * neutral + colorSmileBase * smile + colorSadBase * sadAngry;
    vec3 edgeColor = colorNormalEdge * neutral + colorSmileEdge * smile + colorSadEdge * sadAngry;
    
    // Add time-based shimmering
    baseColor += vec3(sin(time * 0.5 + vUv.x * 5.0) * 0.05);

    vec3 finalColor = baseColor + (fresnel * edgeColor * (1.5 + sadAngry * 0.5)); // Anger boosts fresnel glow slightly
    
    // Smooth contrast
    finalColor = smoothstep(0.0, 1.0, finalColor);
    
    gl_FragColor = vec4(finalColor, 0.95);
  }
`;

export const AuraShaderMaterial = shaderMaterial(
  {
    time: 0,
    smile: 0,
    sadAngry: 0,
  },
  vertexShader,
  fragmentShader
);
