import type {Fixture} from '../core/types';

export const privateLab=false;
export const openWorkbench=async (_f:Fixture,back?:()=>void)=>{back?.()};
export const tuneLab=(f:Fixture,_q:URLSearchParams)=>f;
export const labBackdrop=()=>{};
