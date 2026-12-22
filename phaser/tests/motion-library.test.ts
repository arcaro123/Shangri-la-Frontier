import {readFileSync} from 'node:fs';
import {it,expect,describe} from 'vitest';
import {editions,sampleSequence,sequences,sheetKey,type MotionLibrary} from '../src/animations/library';
import type {Fixture} from '../src/core/types';

const root='public/fixture/';
const lib=JSON.parse(readFileSync(root+'motion.json','utf8')) as MotionLibrary;
const f=JSON.parse(readFileSync(root+'fixture.json','utf8')) as Fixture;

describe('Original animation library',()=>{
  it('only registers the 18 approved identities and the intended assets',()=>{
    expect(lib.entries.filter(e=>!e.boss)).toHaveLength(10);
    expect(lib.entries.filter(e=>e.boss)).toHaveLength(8);
    expect(new Set(lib.entries.map(e=>e.id)).size).toBe(18);
    expect(lib.entries.filter(e=>e.rare)).toHaveLength(3);
    expect(lib.entries.filter(e=>e.material)).toHaveLength(6);
    expect(Object.keys(lib.sheets)).toHaveLength(358);
    expect(Object.keys(f.art).some(key=>key.includes('/'))).toBe(false);
  });
  for(const entry of lib.entries)it('resolves every displayed frame for '+entry.id,()=>{
    const seen=new Set<string>();
    for(const ed of editions(lib,entry)){
      for(const action of Object.keys(sequences(entry,ed))){
        const frames=sampleSequence(f,lib,entry,ed,action);
        expect(frames.length).toBeGreaterThan(1);
        for(const sample of frames)for(const layer of [sample,sample.previous]){
          if(!layer)continue;
          const key=sheetKey(lib,entry,ed,layer.role);
          const sheet=lib.sheets[key];
          if(!seen.has(key)){
            seen.add(key);
            // IHDR stores the PNG width and height in network byte order.
            const data=readFileSync(root+key+'.png');
            expect(data.readUInt32BE(16)).toBe(sheet.width*sheet.columns);
            expect(data.readUInt32BE(20)).toBe(sheet.height*sheet.frames/sheet.columns);
          }
          if(!Number.isInteger(layer.index)||layer.index<0||layer.index>=sheet.frames||
            !(layer.alpha>=0&&layer.alpha<=1))throw Error(key+' '+action+' '+JSON.stringify(layer));
        }
      }
    }
    const needed=entry.size?72/2:Object.keys(f.clips[entry.sheet]).length*editions(lib,entry).length;
    expect(seen.size).toBe(needed);
  });
});
