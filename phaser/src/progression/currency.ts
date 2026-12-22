export const brases=(n:number)=>n+(n===1?' brasa':' brases');
export const emberWords=(text:string)=>text.replaceAll('cel·les','brases').replace(/\bcel·la\b/g,'brasa');
