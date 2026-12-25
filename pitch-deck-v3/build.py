def door(x,y,up,w=26):  # gap in a horizontal wall + leaf + swing
    s=-1 if up else 1
    return f'<path class="gap" d="M{x-w/2} {y}h{w}"/><path class="thin" d="M{x-w/2} {y}v{s*w}A{w} {w} 0 0 {1 if up else 0} {x+w/2} {y}"/>'
def stair(x,y,w,h,n):
    return f'<rect class="thin" x="{x}" y="{y}" width="{w}" height="{h}"/>'+''.join(f'<path class="thin" d="M{x} {y+h*i/n:.1f}h{w}"/>' for i in range(1,n))
s='<path class="wall" d="M888 353H1190V439H1448V353H1707V827H888Z"/>'
s+='<path class="wall in" d="M888 547H1707M888 601H1707M975 353V547M1190 439V547M1287 439V547M1362 439V547M1448 439V547M1643 353V547M1050 601V827M1190 601V827M1287 601V827M1362 601V827M1448 601V827M1578 601V827"/>'
s+=stair(899,431,65,103,8)+stair(1203,452,71,82,7)+stair(1651,478,48,61,6)
s+=''.join(door(x,547,0) for x in(932,1061,1240,1323,1403,1546,1675))+''.join(door(x,601,0) for x in(992,1071,1240,1323,1406,1514,1662))
s+=''.join(f'<path class="gap" d="M{x} 827h52"/><path class="thin" d="M{x} 823h52M{x} 831h52"/>' for x in(944,1094,1487,1617))
s+='<path class="gap" d="M888 548v38"/><path class="thin" d="M888 586h38A38 38 0 0 0 888 548"/>'
s+='<path class="gap" d="M1299 827h40"/><path class="thin" d="M1299 827v-40A40 40 0 0 1 1339 827"/>'
# the two problem doors
s+='<path class="gap" d="M1313 439h26"/><path class="thin" d="M1313 439v-26A26 26 0 0 1 1339 439"/>'
s+='<path class="gap" d="M1707 560v28"/><path class="thin" d="M1707 588h-28A28 28 0 0 1 1707 560"/>'
html='''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DrawFix AI</title><link rel="icon" href="logo.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700&display=swap" rel="stylesheet">
<style>
:root{--ivory:#f1ede4;--ink:#141413;--clay:#dc764c;--clay-text:#cf5a30;--red:#e0211b}
*{margin:0;box-sizing:border-box}
html,body{height:100%;background:var(--ivory);overflow:hidden;font-family:"Inter Tight","Helvetica Neue",Arial,sans-serif;color:var(--ink)}
#stage{position:absolute;left:50%;top:50%;width:1672px;height:941px;transform-origin:0 0}
.slide{position:absolute;inset:0;visibility:hidden}.slide.play{visibility:visible}
.slide>*{position:absolute}
.brand{left:60px;top:32px;display:flex;align-items:center;gap:18px;font-size:46px;font-weight:600;letter-spacing:-.02em}
.brand img{width:80px;height:80px}
h1{left:60px;top:144px;font-size:75px;line-height:1.02;font-weight:700;letter-spacing:-.032em;white-space:nowrap}
h1 span{display:block}h1 em{font-style:normal;color:var(--red)}h1 .c{color:var(--clay-text)}
.panel{left:30px;top:472px;width:1612px;height:435px;border-radius:36px;background:var(--clay)}
.cover .paper{inset:-470px -900px;background:radial-gradient(circle at 74% 44%,#fffaf0 0,rgba(255,250,240,0) 34%),repeating-linear-gradient(0deg,rgba(207,90,48,.07) 0 1.5px,transparent 1.5px 44px),repeating-linear-gradient(90deg,rgba(207,90,48,.07) 0 1.5px,transparent 1.5px 44px)}
.cover .for.end{left:auto;right:30px;width:590px;flex-wrap:wrap;justify-content:flex-end}
.cover h1{top:146px;font-size:77px}
.cover .panel{top:446px;height:465px;background:linear-gradient(100deg,#e58358,#cf5a30);box-shadow:0 26px 50px -18px rgba(150,60,25,.45)}
.cover .sheet{left:64px;top:478px;width:606px;height:401px;border-radius:14px}
.cover .sheet svg{left:24px;top:24px;width:558px;height:354px}
.cover .note{left:690px;width:290px;padding:16px 14px 17px;border-radius:18px;background:#fff;gap:11px;box-shadow:0 10px 22px rgba(70,25,5,.2)}
.cover .note b{font-size:25px;line-height:32px}.cover .note span{font-size:20px;line-height:25px}
.cover .arrow{left:672px;top:644px}.cover .pill{left:732px;top:650px;background:var(--ink);color:#fff}
.cover .arrow path{stroke:#fff}
.cover .building{left:958px;top:216px;width:716px;filter:drop-shadow(0 18px 20px rgba(60,25,10,.32))}
.sheet{left:76px;top:500px;width:566px;height:378px;background:#fdfdfb;box-shadow:0 10px 20px rgba(70,25,5,.28);overflow:hidden}
.sheet svg{position:absolute;left:20px;top:22px;width:526px;height:334px;overflow:visible}
.wall{fill:none;stroke:var(--ink);stroke-width:7}.in{stroke-width:5}
.thin{fill:none;stroke:var(--ink);stroke-width:1.8}.gap{fill:none;stroke:#fdfdfb;stroke-width:9}
.pen{fill:none;stroke:var(--red);stroke-width:7;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1}
.num{opacity:0}.num circle{fill:var(--red)}.num text{fill:#fff;font-size:29px;font-weight:700;text-anchor:middle}
.scan{position:absolute;top:0;bottom:0;left:0;width:3px;background:var(--red);opacity:0}
.note{left:668px;width:310px;display:flex;gap:14px;align-items:flex-start;opacity:0}
.note i{flex:none;width:34px;height:34px;border-radius:50%;background:var(--red);color:#fff;font-style:normal;font-weight:700;font-size:21px;line-height:34px;text-align:center}
.note b{display:block;font-size:29px;line-height:34px;font-weight:700;letter-spacing:-.015em;white-space:nowrap}
.note span{display:block;margin-top:3px;font-size:23px;line-height:28px;font-weight:500;white-space:nowrap}
.arrow{left:664px;top:654px;width:330px;height:70px;overflow:visible}
.arrow path{fill:none;stroke:var(--ink);stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round}
.line{stroke-dasharray:1;stroke-dashoffset:1}.head{opacity:0}
.pill{left:716px;top:660px;width:196px;height:58px;border-radius:29px;background:#fff;font-size:30px;font-weight:600;letter-spacing:-.015em;text-align:center;line-height:58px}
.building{left:960px;top:225px;width:708px}
/* slide 2 */
.photo{left:652px;top:32px;width:990px;height:660px;border-radius:28px;object-fit:cover}
.lead{left:60px;top:446px;font-size:38px;font-weight:600;letter-spacing:-.02em;line-height:1.1}
.big{left:60px;top:486px;font-size:84px;font-weight:700;letter-spacing:-.035em;line-height:.98;color:var(--red)}
.steps{left:30px;top:722px;width:1612px;height:187px;border-radius:36px;background:var(--clay);padding:26px;display:flex;gap:14px}
.steps div{flex:1;border-radius:16px;background:#fff;padding:22px 26px;font-size:30px;font-weight:600;letter-spacing:-.015em;line-height:36px;white-space:nowrap}
.steps b{display:block;margin-top:4px;font-size:46px;line-height:52px;letter-spacing:-.03em}
.steps .r{color:var(--red)}.steps .a{flex:1.15;background:var(--ink);color:#fff}
.play .scan{animation:scan 1.5s .2s linear both}
.play .p1{animation:draw .3s 1s ease-out forwards}.play .n1{animation:show .15s 1.25s forwards}.play .t1{animation:rise .25s 1.3s ease-out forwards}
.play .p2{animation:draw .3s 1.65s ease-out forwards}.play .n2{animation:show .15s 1.9s forwards}.play .t2{animation:rise .25s 1.95s ease-out forwards}
.play .line{animation:draw .35s 2.4s ease-in-out forwards}.play .head{animation:show .1s 2.7s forwards}
.for{left:412px;top:44px;display:flex;gap:12px}
.for b{height:56px;padding:0 24px;border-radius:28px;border:2px solid #cfc7b8;background:#fff;font-size:27px;line-height:52px;font-weight:600;letter-spacing:-.02em;white-space:nowrap}
.for b.r{border-color:var(--clay-text);background:none;color:var(--clay-text)}
@keyframes scan{0%{transform:translateX(0);opacity:1}97%{opacity:1}100%{transform:translateX(603px);opacity:0}}
@keyframes draw{to{stroke-dashoffset:0}}@keyframes show{to{opacity:1}}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
/* slide 3 */
.ev{border-radius:18px;overflow:hidden;height:276px}
.ph{left:76px;width:500px;background-size:cover;background-position:center;color:#fff}
.ph::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,20,19,.88),rgba(20,20,19,.5) 48%,transparent 78%)}
.ph div{position:absolute;left:28px;bottom:22px;font-size:25px;line-height:32px;font-weight:500}
.ph b{display:block;font-size:104px;line-height:.95;letter-spacing:-.04em}.ph strong{display:block;font-size:31px;line-height:38px;font-weight:700;letter-spacing:-.015em}
.ph small{position:absolute;right:12px;bottom:8px;font-size:13px;text-shadow:0 1px 3px #000}
.nw{left:592px;width:536px;background:#fff;display:flex;align-items:center}.nw img{width:100%;display:block}
.clip{left:1152px;top:60px;width:490px;height:745px;border-radius:28px;object-fit:cover;background:#141413}
.src{left:76px;top:862px;font-size:18px;line-height:24px;font-weight:500;color:#fff}
/* slide 4 */
.bg{left:436px;top:-92px;width:1238px;height:697px;-webkit-mask:linear-gradient(90deg,transparent,#000 26%,#000 98.2%,transparent),linear-gradient(transparent,#000 14%,#000 88%,transparent);-webkit-mask-composite:source-in;mask:linear-gradient(90deg,transparent,#000 26%,#000 98.2%,transparent),linear-gradient(transparent,#000 14%,#000 88%,transparent);mask-composite:intersect}
.sky{inset:-470px -900px;background:linear-gradient(100deg,var(--ivory),#f6ebe1 45%,#eee9ea 100%)}
.num4{left:60px;top:322px;font-size:130px;line-height:1;font-weight:700;letter-spacing:-.045em}
.ref{font-size:20px;line-height:26px;font-weight:500;letter-spacing:-.01em;color:#6b665c}
.num4 span{display:block;margin-top:6px;font-size:33px;line-height:38px;font-weight:600;letter-spacing:-.02em}
.cost{left:30px;top:556px;width:1612px;height:357px;border-radius:36px;background:#fff;display:grid;grid-template-columns:1fr 1fr 1fr;padding:38px 0}
.cost div{padding:0 44px;border-left:2px solid #e8e2d6;font-size:29px;line-height:37px;font-weight:500;letter-spacing:-.015em;position:relative}
.cost div:first-child{border:0}
.cost b{display:block;font-size:29px;line-height:34px;font-weight:700;color:var(--clay-text)}
.cost strong{display:block;margin:8px 0 12px;font-size:78px;line-height:80px;font-weight:700;letter-spacing:-.045em;white-space:nowrap}
.cost .k strong{color:var(--red)}
.cost ul{list-style:none;display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;margin-top:10px;padding:0}
.cost li{font-size:18px;line-height:22px;white-space:nowrap}.cost li i{display:block;font-style:normal;font-size:32px;line-height:34px;font-weight:700;letter-spacing:-.03em}
.cost small{position:absolute;left:44px;bottom:0;font-size:18px;line-height:22px;color:#6d6a63}
/* slide 5 */
.desk{left:-2px;top:-2px;width:1676px;height:945px}
.desk{--m:linear-gradient(90deg,transparent .5%,#000 11%,#000 97.8%,transparent 99.9%),linear-gradient(transparent,#000 5%,#000 95%,transparent);-webkit-mask:var(--m);-webkit-mask-composite:source-in;mask:var(--m);mask-composite:intersect}
.veil{left:0;top:0;width:700px;height:941px;background:linear-gradient(90deg,rgba(241,237,228,.82),rgba(241,237,228,.7) 60%,transparent)}
.screen{left:627px;top:113px;width:990px;height:551px;overflow:hidden;background:#fff}
.screen .app{width:100%;height:100%;object-fit:cover}
.do div{transition:opacity .3s}.do.on div{opacity:.32}.do.on div.now{opacity:1}
.screen img{position:absolute;left:-101px;top:-88px;width:1192px}
.say{left:60px;top:452px;width:500px;font-size:34px;line-height:43px;font-weight:600;letter-spacing:-.02em}
.do{left:30px;top:716px;width:1612px;height:195px;border-radius:36px;background:#fff;display:grid;grid-template-columns:1fr 1fr 1fr;padding:32px 0}
.do div{padding:0 44px;border-left:2px solid #e8e2d6;font-size:26px;line-height:34px;font-weight:500;letter-spacing:-.015em}.do div:first-child{border:0}
.do b{display:block;margin-bottom:8px;font-size:44px;line-height:50px;font-weight:700;letter-spacing:-.035em}.do b i{font-style:normal;color:var(--clay-text);margin-right:14px}
/* slide 6 */
.cmp{left:60px;top:330px;width:1552px;height:556px;display:grid;grid-template-columns:340px 1fr 640px;grid-template-rows:84px repeat(4,118px)}
.cmp>*{display:flex;align-items:center;white-space:nowrap;letter-spacing:-.025em;border-top:2px solid #d9d2c4}
.cmp>:nth-child(-n+3){border-top:0}
.cmp .w{font-size:36px;font-weight:700}
.cmp .o{font-size:36px;font-weight:500;color:#6b665c}
.cmp .g{padding-left:44px;background:var(--clay);color:#fff;font-size:42px;font-weight:700;letter-spacing:-.035em;border-color:rgba(255,255,255,.35)}
.cmp .h{font-size:32px;font-weight:600}.cmp .o.h{color:var(--red);font-weight:700}
.cmp .g.h{border-radius:30px 30px 0 0;font-size:32px}.cmp .g.z{border-radius:0 0 30px 30px}
/* slide 7 */
.qr{right:60px;top:36px;display:flex;align-items:center;gap:26px;text-align:right;font-size:28px;line-height:36px;font-weight:500;letter-spacing:-.02em;color:#6b665c}
.qr b{display:block;font-size:46px;line-height:54px;font-weight:700;letter-spacing:-.035em;color:var(--ink)}
.qr img{width:240px;height:240px;padding:14px;border-radius:26px;background:#fff}
.team{left:60px;top:304px;display:flex;gap:23px}
.team div{width:292px;font-size:30px;line-height:36px;font-weight:500;letter-spacing:-.02em;color:#6b665c}
.team img{display:block;width:292px;height:420px;border-radius:28px;object-fit:cover;margin-bottom:22px}
.team span{display:block;color:var(--clay-text);font-weight:600}
.team b{display:block;font-size:35px;line-height:40px;font-weight:700;letter-spacing:-.035em;color:var(--ink);white-space:nowrap}
@media(prefers-reduced-motion:reduce){.play *{animation:none!important}.pen,.line{stroke-dashoffset:0}.num,.note,.head{opacity:1}}
</style></head><body>
<main id="stage">
<section class="slide cover" data-loop="6500">
<div class="paper"></div>
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<div class="for end"><b>For government reviewers</b><b>For architects</b><b class="r">BNBC 2020 rules</b></div>
<h1><span>Review building plans faster.</span><span class="c">Get permits sooner.</span><span>Fix drawings by government rules.</span></h1>
<div class="panel"></div>
<div class="sheet" role="img" aria-label="Floor plan with two mistakes marked in red"><svg viewBox="858 323 880 558">PLAN
<path class="pen p1" pathLength="1" d="M1352 396C1318 374 1276 392 1274 424C1272 460 1312 476 1348 464C1384 452 1386 410 1340 390"/>
<path class="pen p2" pathLength="1" d="M1722 532C1690 516 1652 540 1652 576C1652 612 1690 630 1720 616C1750 602 1752 552 1708 526"/>
<g class="num n1"><circle cx="1398" cy="392" r="21"/><text x="1398" y="402">1</text></g>
<g class="num n2"><circle cx="1660" cy="636" r="21"/><text x="1660" y="646">2</text></g>
</svg><div class="scan"></div></div>
<div class="note t1" style="top:516px"><i>1</i><div><b>Exit door too narrow</b><span>0.78 m. Rule: 1 m or more</span></div></div>
<svg class="arrow" viewBox="0 0 330 70"><path class="line" pathLength="1" d="M0 35H326"/><path class="head" d="M310 21L327 35L310 49"/></svg>
<div class="pill">AI check</div>
<div class="note t2" style="top:752px"><i>2</i><div><b>Exit door is locked</b><span>People cannot get out</span></div></div>
<img class="building" src="img/building.png" alt="Finished building">
</section>
<section class="slide">
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<h1 style="top:146px;font-size:86px"><span>Has your</span><span>plan ever been</span><span class="c">sent back?</span></h1>
<div class="lead">Approval can take</div><div class="big">about<br>6 months</div><div class="ref" style="left:62px;top:664px">Example: sent back 4 times. Source: The Daily Star</div>
<img class="photo" src="img/rejected.jpg" alt="An architect with three rejected plans">
<div class="steps"><div class="a">First check<b>45 days</b></div><div class="r">Rejected<b>+30 days</b></div><div class="r">Rejected<b>+30 days</b></div><div class="r">Rejected<b>+30 days</b></div><div class="r">Rejected<b>+30 days</b></div></div>
</section>
<section class="slide">
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<h1 style="top:146px;font-size:63px"><span>When rules are missed, <em>people die.</em></span></h1>
<div class="panel" style="top:236px;height:671px"></div>
<div class="ev ph" style="top:270px;background-image:url(img/photo-bailey.jpg)"><div><b>46</b><strong>died, Bailey Road</strong>Only one stair</div><small>Photo: Mahmud Hossain Opu / Dhaka Tribune</small></div>
<div class="ev nw" style="top:270px"><img src="img/news-dailystar.jpg" alt="The Daily Star: Bailey Road Inferno: Rajuk finds gross violation of rules"></div>
<div class="ev ph" style="top:562px;background-image:url(img/photo-mirpur.jpg)"><div><b>16</b><strong>died, Mirpur</strong>Roof door locked</div><small>Photo: Mahmud Hossain Opu / Dhaka Tribune</small></div>
<div class="ev nw" style="top:562px"><img src="img/news-tbs.jpg" alt="The Business Standard: Locked roof door, toxic gas caused most deaths in Mirpur fire"></div>
<video class="clip" src="img/bailey.mp4" poster="img/bailey.jpg" muted loop playsinline preload="auto"></video>
<div class="src" style="left:1160px;top:822px;font-size:22px;line-height:28px;font-weight:600">Bailey Road fire, 29 Feb 2024<br><span style="font-size:18px;font-weight:500">Video: Desh TV, Somoy TV</span></div>
<div class="src">The Daily Star, 3 Apr 2024 · The Business Standard, 14 Oct 2025 · Dhaka Tribune · Prothom Alo</div>
</section>
<section class="slide">
<div class="sky"></div><img class="bg" src="img/growth.jpg" alt="New buildings going up in Dhaka">
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<h1 style="top:136px;font-size:88px"><span>Bangladesh is</span><span class="c">growing fast.</span></h1>
<div class="num4">~95,000<span>new buildings every year<br>in the Dhaka area</span></div><div class="ref" style="left:322px;top:507px">Source: The Daily Star, 2019</div>
<div class="cost"><div><b>Time</b><strong>10,985</strong>applications in only 7 months.<br>Sent back? Wait 30 more days.<small>Source: The Financial Express, The Daily Star</small></div>
<div><b>Investor money</b><strong>Stuck</strong>Land bought. Loan running.<br>Work cannot start.<small>Source: The Financial Express</small></div>
<div class="k"><b>Lives, last 10 years</b><strong>142 killed</strong>4 big fires. Exits locked or missing.<ul><li><i>26</i>FR Tower</li><li><i>54</i>Hashem Foods</li><li><i>46</i>Bailey Road</li><li><i>16</i>Mirpur</li></ul><small>Source: The Daily Star, NPR, TBS</small></div></div>
</section>
<section class="slide">
<img class="desk" src="img/p4.jpg" alt=""><div class="veil"></div>
<div class="screen"><video class="app" src="img/app-demo.mp4" muted loop playsinline preload="auto"></video></div>
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<h1 style="top:158px;font-size:84px"><span>That’s why</span><span>we built</span><span class="c">DrawFix AI.</span></h1>
<div class="say">AI that checks your drawing<br>by Bangladesh government rules.</div>
<div class="do"><div><b><i>1</i>Finds mistakes fast</b>Checks every floor by BNBC 2020<br>and Dhaka building rules</div><div><b><i>2</i>Suggests the fix</b>You approve it, then it<br>checks the plan again</div><div><b><i>3</i>Shows it in 3D</b>See the fixed building<br>before you build</div></div>
</section>
<section class="slide">
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<h1 style="top:136px;font-size:82px"><span>Faster approval. Less loan interest.</span><span class="c">Safer buildings.</span></h1>
<div class="cmp"><div class="h"></div><div class="o h">Before</div><div class="g h">With DrawFix AI</div>
<div class="w">Review officer</div><div class="o">Checks every line by hand</div><div class="g">Reviews plans faster</div>
<div class="w">Investor</div><div class="o">Land bought, work waiting</div><div class="g">Starts business sooner</div>
<div class="w">Homeowner</div><div class="o">Pays loan interest while waiting</div><div class="g">Pays less loan interest</div>
<div class="w">People in a fire</div><div class="o">No safe way out</div><div class="g z">A clear way out</div></div>
</section>
<section class="slide">
<div class="brand"><img src="logo.svg" alt="">DrawFix AI</div>
<h1 style="top:150px;font-size:104px"><span>Our <b class="c">team</b></span></h1>
<div class="qr"><div><b>Try it now</b>drawfix-ai.onrender.com</div><img src="img/qr.svg" alt="QR code to the live app"></div>
<div class="team"><div><img src="team/ismail-card.jpg" alt="Ismail H Hridoy"><span>Team Leader</span><b>Ismail H Hridoy</b></div><div><img src="team/alhin-card.jpg" alt="Alhin Arabia Tonu"><span>Deep Learning</span><b>Alhin Arabia Tonu</b></div><div><img src="team/montasin-card.jpg" alt="Montasin Mamun"><span>AI / ML</span><b>Montasin Mamun</b></div><div><img src="team/barkat-card.jpg" alt="Barkat Ullah Shah Riyad"><span>Researcher</span><b>Barkat Ullah<br>Shah Riyad</b></div><div><img src="team/arafat-card.jpg" alt="Arafat Islam"><span>Backend</span><b>Arafat Islam</b></div></div>
</section>
</main>
<script>
const s=document.getElementById('stage');
function fit(){const k=Math.min(innerWidth/1672,innerHeight/941);s.style.transform='scale('+k+') translate(-50%,-50%)'}
addEventListener('resize',fit);fit();
const all=[...document.querySelectorAll('.slide')];let n=-1,timer;
function play(){const c=all[n];c.classList.remove('play');void c.offsetWidth;c.classList.add('play')
all.forEach(s=>s.querySelectorAll('video').forEach(v=>{if(s===c){v.currentTime=0;v.play().catch(()=>{})}else v.pause()}))}
function go(i){i=Math.max(0,Math.min(all.length-1,i));if(i===n)return;if(n>=0)all[n].classList.remove('play');n=i;history.replaceState(null,'','#'+(n+1));replay()}
function replay(){clearInterval(timer);play();if(all[n].dataset.loop)timer=setInterval(play,+all[n].dataset.loop)}
addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' ','Enter'].includes(e.key))go(n+1);else if(['ArrowLeft','PageUp','Backspace'].includes(e.key))go(n-1);else if(e.key==='r')replay();else if(e.key==='f')document.documentElement.requestFullscreen()});
addEventListener('click',e=>go(n+(e.clientX<innerWidth*.25?-1:1)));
const app=document.querySelector('.app'),steps=document.querySelector('.do');
app.addEventListener('timeupdate',()=>{const t=app.currentTime,k=t<2.15?0:t<4.05?1:2;steps.classList.add('on');[...steps.children].forEach((d,i)=>d.classList.toggle('now',i===k))});
addEventListener('hashchange',()=>go((+location.hash.slice(1)||1)-1));
go((+location.hash.slice(1)||1)-1);
</script></body></html>'''
open('index.html','w').write(html.replace('PLAN',s))

import base64,re
t=open('index.html').read()
def emb(m):
    f=m[1];k={'png':'image/png','jpg':'image/jpeg','mp4':'video/mp4','svg':'image/svg+xml'}[f[-3:]]
    return '"data:'+k+';base64,'+base64.b64encode(open(f,'rb').read()).decode()+'"'
open('drawfix-deck.html','w').write(re.sub(r'"((?:img/|team/)?[\w-]+\.(?:png|jpg|svg|mp4))"',emb,re.sub(r'url\((img/[\w-]+\.jpg)\)',lambda m:'url('+emb(m).replace('"','')+')',t)))
