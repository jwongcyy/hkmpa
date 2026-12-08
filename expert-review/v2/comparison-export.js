// Produce a native Excel workbook from the same ten-site snapshot used by the radar.
async function buildComparisonWorkbook(sites, elements, template) {
  const zip = await JSZip.loadAsync(template);
  const text = value => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function column(index) {
    let name = '';
    for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) {
      name = String.fromCharCode(65 + (n - 1) % 26) + name;
    }
    return name;
  }
  function cell(address, value, style = 19) {
    const attr = ' r="' + address + '" s="' + style + '"';
    if (typeof value === 'number') return '<c' + attr + '><v>' + value + '</v></c>';
    return '<c' + attr + ' t="inlineStr"><is><t xml:space="preserve">' + text(value) + '</t></is></c>';
  }
  function row(n, content, height) {
    return '<row r="' + n + '"' + (height ? ' ht="' + height + '" customHeight="1"' : '') + '>' + content.join('') + '</row>';
  }
  function worksheet(rows, widths, merges, pane) {
    const cols = widths.map((width, i) => '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + width + '" customWidth="1"/>');
    return '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ' + pane + ' state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + cols.join('') + '</cols><sheetData>' + rows.join('') + '</sheetData>' +
      '<mergeCells count="' + merges.length + '">' + merges.map(ref => '<mergeCell ref="' + ref + '"/>').join('') + '</mergeCells></worksheet>';
  }
  const questions = sites[0].scoreRows.map(r => r.question);
  const siteRows = sites.map(site => new Map(site.scoreRows.map(r => [r.question.id,r])));
  const finalCol = column(3 + 4 * sites.length);
  const merges = ['A1:'+finalCol+'1','A2:'+finalCol+'2','A3:D3'];
  const groups = [cell('A3','Assessment questions',9)];
  const headings = ['Item','Question','WCPA element','Maximum'];
  const widths = [12,59,17,12];
  sites.forEach((site,i) => {
    const first = 4+i*4;
    groups.push(cell(column(first)+'3',site.code,i%2===0?12:15));
    merges.push(column(first)+'3:'+column(first+3)+'3');
    headings.push('Score','Draft data confidence','Score source','Draft rationale / evidence');
    widths.push(21,20,22,54);
  });
  const matrix = [
    row(1,[cell('A1','Hong Kong protected areas · Site comparison',3)],32),
    row(2,[cell('A2','Scores match the radar. H = high, M = medium, L = low. Confidence belongs to the draft evidence. A dash indicates no rating. Only numeric scores contribute to the radar.',6)],30),
    row(3,groups,23),
    row(4,headings.map((v,i)=>cell(column(i)+'4',v,17)),33)
  ];
  questions.forEach((q,i) => {
    const n=i+5, style=i%2 ? 20 : 19;
    let label=cell('B'+n,q.question,style);
    if(q.previousAssessment){
      const previous=text(q.previousAssessment.question);
      const current=q.max>0?q.parentQuestion+' · '+q.question:'Retired';
      label='<c r="B'+n+'" s="'+style+'" t="inlineStr"><is><r><rPr><strike/></rPr><t>'+previous+'</t></r><r><t xml:space="preserve">\n'+text(current)+'</t></r></is></c>';
    }
    const cells=[cell('A'+n,q.id,style),label,cell('C'+n,q.element,style),cell('D'+n,q.max,style)];
    let lines=Math.ceil((q.question.length+(q.previousAssessment?.question.length||0))/48)+1;
    siteRows.forEach((lookup,siteIndex)=>{
      const r=lookup.get(q.id),source=r.question;
      const prior=source.previousAssessment;
      let evidence=source.evidence||'';
      if (!evidence && prior?.evidence) evidence='Previous assessment · '+prior.evidence;
      lines=Math.max(lines,Math.ceil(evidence.length/45)+1);
      const basis=r.hasReview?'Saved review (draft '+(source.draftScore??'unscored')+')':'Draft';
      const values=[r.score??r.status,source.confidence||'—',basis,evidence];
      values.forEach((v,j)=>cells.push(cell(column(4+siteIndex*4+j)+n,v,style)));
    });
    matrix.push(row(n,cells,Math.min(409,Math.max(40,lines*15))));
  });
  zip.file('xl/worksheets/sheet1.xml',worksheet(matrix,widths,merges,'xSplit="4" ySplit="4" topLeftCell="E5" activePane="bottomRight"'));

  const header=['Site','WCPA element','Points earned','Scored maximum','Score','Questions scored','Active questions'];
  const totals=[
    row(1,[cell('A1','Radar summary · Hong Kong protected areas',3)],32),
    row(2,[cell('A2','Percentages use the maximum points on scored questions. Numeric zero counts as a score.',6)],26),
    row(3,header.map((h,i)=>cell(column(i)+'3',h,17)),32)
  ];
  const end=questions.length+4;
  const range=col=>"'Site comparison'!$"+col+"$5:$"+col+"$"+end;
  sites.forEach((site,i)=>{
    const scores=range(column(4+i*4)), max=range('D'), element=range('C');
    [site,...site.stats].forEach((stat,j)=>{
      const n=totals.length+1, filter=j?'--('+element+'=B'+n+'),':'';
      const numeric='--ISNUMBER('+scores+')';
      const formulas=[
        j?'SUMIF('+element+',B'+n+','+scores+')':'SUM('+scores+')',
        'SUMPRODUCT('+filter+numeric+','+max+')',
        'IF(D'+n+'=0,"",C'+n+'/D'+n+')',
        'SUMPRODUCT('+filter+numeric+')',
        'SUMPRODUCT('+filter+'--('+max+'>0))'
      ];
      const values=[stat.earned,stat.possible,stat.possible?stat.earned/stat.possible:null,stat.count,stat.active];
      const cells=[cell('A'+n,site.code),cell('B'+n,j?elements[j-1]:'Overall')];
      formulas.forEach((f,k)=>{
        const v=values[k],address=column(k+2)+n;
        cells.push('<c r="'+address+'" s="'+(k===2?21:19)+'"'+(v===null?' t="str"':'')+'><f>'+text(f)+'</f><v>'+(v??'')+'</v></c>');
      });
      totals.push(row(n,cells,20));
    });
  });
  zip.file('xl/worksheets/sheet2.xml',worksheet(totals,[17,20,17,18,14,19,18],['A1:G1','A2:G2'],'ySplit="3" topLeftCell="A4" activePane="bottomLeft"'));
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
