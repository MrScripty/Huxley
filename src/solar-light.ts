/** MapLibre intensity is the direct/fill balance, not absolute solar irradiance.
 * Its patterned extrusion shader uses (1 - intensity) for a fully unlit face.
 * Keep a bounded daylight floor while preserving low-sun/night interpolation.
 */
const brightnessAnchors = [[-18,.18],[-6,.27],[0,.44],[15,.88],[45,.96],[90,.92]] as const;
export function solarVisualBrightness(elevation:number):number {
 const el=Math.max(-18,Math.min(90,elevation));
 let i=brightnessAnchors.findIndex(([a])=>a>=el);if(i<1)i=1;
 const [a,x]=brightnessAnchors[i-1],[b,y]=brightnessAnchors[i];
 return x+(y-x)*(el-a)/(b-a);
}
export function directVisualIntensity(brightness:number):number {
 return brightness<=.44?brightness:.44+(brightness-.44)*.46;
}
