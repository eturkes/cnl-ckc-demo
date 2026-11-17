const fs=require('node:fs');
for(const [input,output]of [['.scratch/layout-stock-valid.log','.scratch/layout-stock-default-counts.json'],['.scratch/layout-stock-fast-valid.log','.scratch/layout-stock-fast-counts.json']]){
 const rows=fs.readFileSync(input,'utf8').split('\n').filter(line=>line.startsWith('layout-check: R1-R3/R5-R6 hold;'));
 if(rows.length!==1)throw Error('expected one complete green summary');const line=rows[0];
 fs.writeFileSync(output,line.slice(line.indexOf('{'),line.lastIndexOf('}')+1)+'\n');
}
