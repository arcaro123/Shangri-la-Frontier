import {readFileSync,readdirSync} from 'node:fs';
import {expect,test} from 'vitest';

const folder=new URL('../public/scene-art/',import.meta.url);
const themes=['coves','mines','panta','gel','cristall','tron','fortalesa','cripta'];
test('ships one lightweight backdrop for each biome, not for the exterior mask',()=>{
  const keys=themes.map(theme=>theme+'-distance.webp');
  expect(readdirSync(folder).sort()).toEqual(keys.sort());
  for(const key of keys){
    const data=readFileSync(new URL(key,folder));
    expect(data.subarray(0,4).toString()).toBe('RIFF');
    expect(data.subarray(8,12).toString()).toBe('WEBP');
    // Keep on-demand loading light on ordinary connections.
    expect(data.length).toBeLessThan(110*1024);
  }
});
