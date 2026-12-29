import type Phaser from 'phaser';
import type {Footing} from './secret-stonework';
import {ink,stoneMix} from './world-material';

type Art=Phaser.GameObjects.Graphics;
export const secretMaterials=[
  {stone:0x485d60,edge:0x829790,mark:0x95c6b0}, // Root-dark shale
  {stone:0x534448,edge:0xa27b58,mark:0xe9a953}, // Oxidised iron and timber
  {stone:0x354d42,edge:0x798456,mark:0x98bd79}, // Moss-covered stone
  {stone:0x49667a,edge:0x8db7c6,mark:0xc2e7ec}, // Layered ice
  {stone:0x4e4669,edge:0x8372ad,mark:0xc7b5ee}, // Amethyst cores
  {stone:0x594c42,edge:0x97805b,mark:0xe3c68a}, // Gilded cloister marble
  {stone:0x585058,edge:0x8f7073,mark:0xd19286}, // Fortified red sandstone
  {stone:0x385459,edge:0x6b9297,mark:0x99ccca}, // Flooded ceramic / stone
] as const;

/** Art stays grounded, subdued and smaller than the interactive objects. */
export function dressSecretFloor(g:Art,f:Footing,biome:number){
  const {x,y}=f,{stone,edge,mark}=secretMaterials[biome];
  const rect=(c:number,a:number,b:number,w:number,h:number,alpha=1)=>g.fillStyle(c,alpha).fillRect(x+a,y+b,w,h);
  const line=(c:number,a:number,b:number,m:number,n:number,alpha=1)=>g.lineStyle(1,c,alpha).lineBetween(x+a,y+b,x+m,y+n);
  g.fillStyle(ink,.55).fillEllipse(x,y-1,24,5);
  switch(biome){
    case 0: // Roots and flat, differently sized mushroom caps.
      line(stone,-9,0,-1,-10);line(stone,-1,-10,5,0);
      rect(stone,-5,-9,2,9);rect(stone,5,-12,2,12);
      rect(edge,-9,-11,11,3);rect(edge,2,-15,9,4);rect(mark,4,-15,4,1,.65);
      break;
    case 1: // Mine reinforcement with iron rivets.
      rect(ink,-10,-20,20,20);rect(stone,-8,-19,16,19);rect(edge,-8,-17,16,3);
      rect(edge,-6,-12,2,10);rect(edge,4,-12,2,10);
      rect(mark,-6,-16,2,2,.48);rect(mark,4,-16,2,2,.48);
      break;
    case 2: // Reeds along broken stone, no healing light.
      rect(stone,-10,-6,20,6);rect(edge,-9,-7,11,2);
      line(mark,-2,-1,-4,-15,.74);line(edge,-4,-13,-7,-17);
      line(mark,4,-1,7,-18,.70);line(edge,6,-14,9,-18);
      break;
    case 3: // A folded edge of permanent ice.
      g.fillStyle(stone,.91).fillTriangle(x-11,y,x-5,y-15,x+5,y)
        .fillTriangle(x-1,y,x+5,y-20,x+12,y);
      line(edge,-11,0,-5,-15);line(mark,0,-1,5,-20,.68);line(edge,5,-20,8,-9);
      break;
    case 4: // Crystals growing from a vein instead of floating above it.
      rect(stone,-11,-6,22,6);
      g.fillStyle(edge,.88).fillTriangle(x-9,y-4,x-2,y-19,x+4,y-4)
        .fillTriangle(x,y-4,x+7,y-14,x+11,y-4);
      line(mark,-7,-6,-2,-18,.79);line(mark,3,-6,7,-13,.69);
      break;
    case 5: // Worn cloister column.
      rect(stone,-10,-4,20,4);rect(edge,-9,-6,18,2);
      rect(stone,-6,-20,12,14);rect(edge,-5,-19,2,11);
      rect(stone,-8,-22,16,3);rect(mark,-6,-21,10,1,.64);
      break;
    case 6: // Fortified rubble with a broken crenel.
      rect(stone,-11,-6,22,6);rect(edge,-11,-6,9,1);
      rect(stone,-8,-14,17,7);rect(edge,-8,-14,16,2);
      rect(stone,-7,-20,5,6);rect(stone,3,-18,6,4);rect(mark,4,-13,3,1,.52);
      break;
    case 7: // Waterline on a low thrice-banded arch fragment.
      rect(stone,-10,-3,20,3);rect(stone,-8,-14,16,11);rect(stone,-5,-18,10,5);
      rect(edge,-8,-13,16,2,.71);rect(edge,-9,-8,18,2,.68);
      rect(mark,-6,-5,12,1,.59);
      break;
  }
}

/** A discovered entrance has a permanent recess and side caps, blending
 * with existing terrain. It does not imitate an interactable door. */
export function revealedSecretThreshold(g:Art,f:Footing,biome:number){
  const {x,y}=f,{stone,edge}=secretMaterials[biome];
  const h=Math.min(58,y-f.roof-6);
  if(h<30)return;
  g.fillStyle(ink,.68).fillRect(x-13,y-h+11,26,h-13).fillRect(x-10,y-h+5,20,8)
    .fillStyle(stoneMix(stone,ink,.23)).fillRect(x-12,y-h+2,24,4)
    .fillRect(x-15,y-h+6,5,9).fillRect(x+10,y-h+6,5,9)
    .fillRect(x-17,y-h+15,6,h-15).fillRect(x+11,y-h+15,6,h-15);
  g.fillStyle(edge,.46).fillRect(x-12,y-h+2,24,1)
    .fillRect(x-16,y-h+15,2,h-15).fillRect(x+14,y-h+15,2,h-15)
    .fillRect(x-17,y-5,6,2).fillRect(x+11,y-5,6,2);
  g.fillStyle(stoneMix(stone,edge,.24),.83).fillRect(x-14,y-3,28,2);
}
