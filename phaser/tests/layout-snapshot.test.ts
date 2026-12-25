import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {Chart} from '../src/ui/chart';
import {check,snapshot,type Catalog} from '../src/saves/snapshot';
import {generateRegion} from '../src/world/generation';
import type {Rules} from '../src/world/generation/room';
import {Expedition,worldFixture} from '../src/world/expedition';

const fixture=(file:string)=>JSON.parse(readFileSync('public/fixture/'+file+'.json','utf8'));
const rules:Rules=fixture('world/rules');
const c:Catalog={book:fixture('home/home'),data:rules.campaign,f:fixture('fixture')};

it('retains the right generated world for each supported campaign checkpoint',()=>{
  const journey=new Journey(rules.campaign);journey.home=new Legacy(c.book);journey.home.intro=true;journey.home.seed=415;
  for(const layout of ['classic','woven','branched','lateral','graded','compact','compact-alt','compact-flat','compact-flat-alt','compact-flat-biome','compact-flat-biome-alt'] as const){
    const old=generateRegion(rules,3,415,journey,layout);
    const g=new Expedition(worldFixture(c.f,old,new URLSearchParams()),old,'',journey),chart=new Chart(old);
    chart.reveal(...old.start,g.transit.found);
    const saved=check(JSON.parse(JSON.stringify(snapshot(journey,g,chart))),c);
    expect(saved.run!.routeLayout).toBe(layout==='classic'?undefined:layout);
    const next=generateRegion(rules,3,415,undefined,saved.run!.routeLayout??'classic'),restoredChart=new Chart(next);
    expect(next.grid).toEqual(old.grid);
    restoredChart.restore(saved.run!.fog);
    expect(restoredChart.save()).toEqual(chart.save());
  }
});
