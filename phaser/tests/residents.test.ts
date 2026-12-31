import {describe,expect,it} from 'vitest';
import {residentProvocation,residentSpeech} from '../src/sanctuary/conversation';
import {neriEarlyGuardians} from '../src/narrative/neri-early-guardians';
import {rememberGuildHoist} from '../src/narrative/iora-gallery';
import {ResidentTemper} from '../src/sanctuary/temper';
import {addGuardianArms} from '../src/weapons/guardian-arms';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {check,revive,snapshot} from '../src/saves/snapshot';
import {readFileSync} from 'node:fs';

const state=()=>({home:{social:{},attempts:0},trust:{}} as unknown as Journey);
describe('sanctuary residents',()=>{
  it('each has a voice, responds to his or her own topic, and can request clarification',()=>{
    const j=state();
    const pairs={iora:['Com va el mapa?','Q'],neri:['Com puc esquivar?','atac'],bram:['Com restauro una sala?','sales'],
      luma:['Quan em puc curar?','flascó'],orun:['Què són els vincles?','peces'],sira:['Què faig amb un encàrrec?','refugi'],
      ves:['Aquests bolets són perillosos?','pantà'],tarek:['Quin gravat puc millorar?','experiència'],eloi:['Com afronto la derrota?','fracassar']};
    const names=[];
    for(const [id,[question,word]] of Object.entries(pairs)){
      const answer=residentSpeech(j,id,question);
      expect(answer.text).toContain(word);
      expect(answer.delta).toBe(0);
      names.push(residentSpeech(j,id,'Qui ets?').text);
      expect(residentSpeech(j,id,'zxqwp fn3').text).not.toBe(answer.text);
    }
    expect(new Set(names).size).toBe(9);
  });
  it('honors thanks, intentional insults, negation, quotations and a bounded apology',()=>{
    const j=state();
    expect(residentSpeech(j,'iora','Gràcies! Com obro el mapa?')).toMatchObject({delta:1});
    expect(residentSpeech(j,'iora','Gràcies per tot.').delta).toBe(0);
    expect(residentSpeech(j,'iora','El meu enemic és un idiota').delta).toBe(0);
    expect(residentSpeech(j,'iora','No ets una idiota').delta).toBe(0);
    expect(residentSpeech(j,'iora','Va dir «et mataré»').delta).toBe(0);
    expect(residentSpeech(j,'iora','Ets una idiota!').delta).toBe(-1);
    expect(residentSpeech(j,'iora','Et mataré!').delta).toBe(0);
    expect(residentProvocation(j,'iora',false)).toBe(-1);
    expect(residentProvocation(j,'iora',true)).toBe(-2);
    expect(residentProvocation(j,'iora',true)).toBe(0);
    expect(residentSpeech(j,'iora','No em sap greu').delta).toBe(0);
    expect(residentSpeech(j,'iora','Perdona’m, ho sento').delta).toBe(2);
    expect(residentSpeech(j,'iora','Ho sento').delta).toBe(0);
    j.home!.attempts++;
    expect(residentSpeech(j,'iora','Ho sento').delta).toBe(1);
  });
  it('warns before defending, telegraphs a single counterattack and can cool off',()=>{
    const d=new ResidentTemper();
    expect(d.step(2,25,0)).toBe('rest');
    expect(d.contact(5)).toBe('warn');
    expect(d.step(6,25,0)).toBe('rest');
    expect(d.contact(38)).toBe('defend');
    expect(d.step(39,70,0)).toBe('chase');
    expect(d.step(40,28,0)).toBe('preparing');
    expect(d.step(69,28,0)).toBe('preparing');
    expect(d.step(70,28,0)).toBe('strike');
    expect(d.step(71,28,0)).toBe('settle');
    expect(d.contact(80)).toBe('hold');
    expect(d.step(133,201,0)).toBe('rest');
    expect(d.defending).toBe(false);
    expect(d.contact(150)).toBe('hold');
    expect(d.contact(240)).toBe('warn');
    expect(d.contact(600)).toBe('warn');
    expect(d.contact(601)).toBe('defend');
    expect(d.step(1120,25,0)).toBe('rest');
  });
});

it('saves only relationship consequences and accepts existing campaigns without dialogue metadata',()=>{
  const read=(name:string)=>JSON.parse(readFileSync('public/fixture/'+name+'.json','utf8'));
  const catalog={f:addGuardianArms(read('fixture')),book:read('home/home'),data:read('world/rules').campaign};
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);
  const old=snapshot(j);delete old.home.social;
  const modern=revive(check(old,catalog),catalog);
  expect(modern.home?.social).toEqual({});
  expect(residentSpeech(modern,'iora','Gràcies! Aquesta frase no queda desada.').delta).toBe(1);
  const saved=check(snapshot(modern),catalog);
  expect(saved.home.social).toEqual({'iora:thanks':0});
  expect(JSON.stringify(saved)).not.toContain('Aquesta frase');
  expect(residentSpeech(revive(saved,catalog),'iora','Gràcies!').delta).toBe(0);
});

it('Neri links the defeated Ogre to learned Mines history, once per campaign',()=>{
  const read=(name:string)=>JSON.parse(readFileSync('public/fixture/'+name+'.json','utf8'));
  const catalog={f:addGuardianArms(read('fixture')),book:read('home/home'),data:read('world/rules').campaign};
  const j=new Journey(catalog.data);j.home=new Legacy(catalog.book);
  const old=revive(check(snapshot(j),catalog),catalog);
  expect(neriEarlyGuardians(old,'neri',true)).toBeUndefined();
  j.records.add(0);j.records.add(1);
  expect(neriEarlyGuardians(j,'neri',true)).toBeUndefined();
  j.home.defeated.DragonBoss=1;
  expect(neriEarlyGuardians(j,'neri',true)).toBeUndefined();
  j.home.guardianVictories.dall_campana=1;
  expect(neriEarlyGuardians(j,'neri',true)).toBeUndefined();
  j.home.guardianVictories.dent_ogre=1;
  j.reset();
  const back=revive(check(snapshot(j),catalog),catalog);
  expect(neriEarlyGuardians(back,'iora',true)).toBeUndefined();
  expect(neriEarlyGuardians(back,'neri',true)).toContain('Els dos records encaixen');
  const talked=revive(check(snapshot(back),catalog),catalog);
  expect(neriEarlyGuardians(talked,'neri',true)).toBeUndefined();
  expect(residentSpeech(talked,'neri','Què saps de l’Ogre?').text).toContain('qui encara havia de tornar');
  talked.free=true;
  expect(neriEarlyGuardians(talked,'neri')).toBeUndefined();
});

it('can ground the same beat in opening the hoist instead of an optional record',()=>{
  const j=new Journey({} as Journey['data']);j.home=new Legacy({} as Legacy['book']);
  j.home.guardianVictories.dent_ogre=1;
  expect(neriEarlyGuardians(j,'neri')).toBeUndefined();
  rememberGuildHoist(j);
  expect(neriEarlyGuardians(j,'neri',true)).toContain('pas dels miners');
  expect(j.records.size).toBe(0);
  expect(j.fragments).toBe(0);
  expect(j.trust.neri).toBeUndefined();
  const mineRecordOnly=new Journey({} as Journey['data']);mineRecordOnly.home=new Legacy({} as Legacy['book']);
  mineRecordOnly.home.unlocked.push('dent_ogre');mineRecordOnly.records.add(1);
  expect(neriEarlyGuardians(mineRecordOnly,'neri',true)).toContain('El record de les Mines');
});
