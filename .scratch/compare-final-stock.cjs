const fs=require('node:fs');
for(const [input,output]of [['.scratch/layout-final-stock.log','.scratch/layout-final-stock-counts.json'],['.scratch/layout-final-stock-fast.log','.scratch/layout-final-stock-fast-counts.json']]){
 const rows=fs.readFileSync(input,'utf8').split('\n').filter(line=>line.startsWith('layout-check: R1-R3/R5-R6 hold;'));
 if(rows.length!==1)throw Error('expected one complete green summary');const row=rows[0];
 fs.writeFileSync(output,row.slice(row.indexOf('{'),row.lastIndexOf('}')+1)+'\n');
}
