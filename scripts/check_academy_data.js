/* Curriculum data integrity check: stub the app globals, eval the academy
   sources, and verify every track/lesson/question/exam is well-formed. */
const fs = require('fs');
global.STATE = { academy:{read:new Set(),quiz:new Set(),qOK:new Set(),exams:new Set()} };
global.localStorage = { getItem:()=>null, setItem:()=>{} };
global.$ = () => ({ innerHTML:'', style:{}, focus(){}, setSelectionRange(){} });
let src = ['aca_part1.js','aca_part2.js','aca_part3.js']
  .map(f => fs.readFileSync('/home/z/my-project/scripts/'+f,'utf8')).join('\n');
src += `
;(function(){
  let lessons=0, quizQ=0, examQ=0; const errs=[];
  for(const t of ACADEMY.tracks){
    if(!t.code || !t.name || !t.blurb) errs.push(t.code+': missing meta');
    for(const l of t.lessons){
      lessons++;
      if(!l.title || !l.secs || l.secs.length<2) errs.push(l.id+': thin lesson');
      if(l.quiz.length!==3) errs.push(l.id+': quiz has '+l.quiz.length+' questions (want 3)');
      l.quiz.forEach((q,i)=>{
        quizQ++;
        if(!(q.a>=0 && q.a<q.opts.length)) errs.push(l.id+' Q'+i+': answer index out of range');
        if(q.opts.length!==4) errs.push(l.id+' Q'+i+': '+q.opts.length+' options');
        if(!q.why || q.why.length<30) errs.push(l.id+' Q'+i+': missing/short explanation');
      });
    }
    if(t.exam.length!==6) errs.push(t.code+': exam has '+t.exam.length+' questions (want 6)');
    t.exam.forEach((q,i)=>{
      examQ++;
      if(!(q.a>=0 && q.a<q.opts.length)) errs.push(t.code+' E'+i+': answer index out of range');
      if(!q.why) errs.push(t.code+' E'+i+': missing explanation');
    });
    // total points available must be sane
  }
  const pts = lessons*2 + quizQ*2 + ACADEMY.tracks.length*30;
  console.log('tracks     :', ACADEMY.tracks.length);
  console.log('lessons    :', lessons);
  console.log('quiz Qs    :', quizQ);
  console.log('exam Qs    :', examQ);
  console.log('glossary   :', ACADEMY.glossary.length, 'terms');
  console.log('max points :', pts, '(lessons ' + lessons*2 + ' + quizzes ' + quizQ*2 + ' + exams ' + ACADEMY.tracks.length*30 + ')');
  console.log(errs.length ? 'ERRORS:\\n' + errs.join('\\n') : 'DATA OK — every question well-formed');
  if(errs.length) process.exit(1);
})();`;
eval(src);
