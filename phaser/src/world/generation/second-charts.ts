/** The second route of each biome has its own connected chamber graph.
 * Coordinates are chart columns/rows, not runtime positions; the seed still
 * varies the local terrain, enemies, side galleries and presentation. */
export const secondCharts=[
  {main:'01 11 12 22 32 31 41 51',rest:'22',fight:'20',secret:'52',branches:['11 10 20 21 22','32 42 41','31 30 40 41','42 52 51']},
  {main:'50 40 41 31 21 22 12 02',rest:'21',fight:'10',secret:'52',branches:['50 51 41','41 42 52 51','31 30 20 10 11 12','21 11']},
  {main:'00 10 20 21 31 32 42 52 51 61',rest:'31',fight:'43',secret:'12',branches:['10 11 12 22 21','20 30 31','31 41 51','32 33 43 42','43 53 52']},
  {main:'52 42 32 31 21 20 10 00',rest:'21',fight:'11',secret:'53',branches:['52 53 43 42','42 41 31','32 22 12 11 21','11 10','20 30 31']},
  {main:'02 12 22 21 31 41 42 43 53',rest:'31',fight:'10',secret:'03',branches:['02 03 13 12','12 11 21','21 20 10 11','31 32 42','41 51 52 42']},
  {main:'02 12 22 21 31 41 42 52 53 63 73',rest:'41',fight:'20',secret:'13',branches:['02 03 13 12','12 11 21','11 10 20 21','21 22 32 42','31 30 40 41','42 43 53','41 51 52']},
  {main:'50 40 30 31 21 22 12 11 01',rest:'21',fight:'32',secret:'02',branches:['50 51 41 40','41 31','31 32 22','21 11 10 20 30','12 02 01','32 42 41']},
  {main:'00 10 11 21 22 32 42 43 53',rest:'22',fight:'31',secret:'03',branches:['10 20 30 31 21','31 41 42','11 12 22','12 13 03','22 23 33 43','42 52']},
] as const;
