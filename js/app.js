const q=s=>document.querySelector(s),K='sipanda_v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SL=['Diajukan','Dalam Verifikasi','Menunggu Teknisi','Sedang Dikerjakan','Menunggu Konfirmasi Pengguna','Selesai','Ditutup','Ditolak'];
const SC=['#e0e7ff','#fef3c7','#fde68a','#bfdbfe','#fbcfe8','#bbf7d0','#e5e7eb','#fecaca'];
const PL=['Rendah','Sedang','Tinggi','Kritis'],PC=['#e5e7eb','#bfdbfe','#fed7aa','#fca5a5'];
const RL={A:'Admin Bid TIK',S:'Pengguna Satker',T:'Teknisi'};
const MENU={S:[['dash','Dasbor'],['new','Buat Pengaduan'],['history','Riwayat Pengaduan'],['track','Lacak Tiket'],['ai','Asisten Troubleshooting'],['chat','Chat Teknisi'],['notifs','Notifikasi'],['profile','Profil'],['settings','Pengaturan']],
A:[['dash','Dasbor'],['complaints','Kelola Pengaduan'],['satkers','Kelola Satker'],['techs','Kelola Teknisi'],['reports','Statistik & Laporan'],['analysis','Analisis Masalah'],['chat','Chat'],['notifs','Notifikasi'],['profile','Profil'],['settings','Pengaturan']],
T:[['dash','Dasbor'],['complaints','Tugas Saya'],['analysis','Analisis Masalah'],['chat','Chat Satker'],['notifs','Notifikasi'],['profile','Profil'],['settings','Pengaturan']]};
const now=()=>new Date().toISOString(),fd=t=>new Date(t).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
function seed(){const d=h=>new Date(Date.now()-h*36e5).toISOString();
const cats=['Komputer / Laptop','Printer','Koneksi Internet','LAN / Jaringan','Perangkat Komunikasi','CCTV / Pengawasan','Aplikasi / Perangkat Lunak','Server / Infrastruktur','Lainnya'].map((name,i)=>({id:i+1,name}));
const u=(id,name,email,role,extra={})=>({id,name,email,role,pw:'demo123',phone:'0812000000'+id,...extra});
const cp=(id,no,sat,by,cat,dev,loc,pr,st,tech,desc,h)=>({id,no,sat,by,rep:U0(by),phone:'0812000002',cat,dev,loc,pr,st,tech,desc,t:d(h),upd:d(h-1),files:[]});
const U0=i=>({2:'Budi Santoso'}[i]||'Pelapor');
const complaints=[cp(1,'SPD-20261110-001',1,2,3,'Router Lantai 2','Ruang Penyidik',2,3,3,'Internet sangat lambat sejak pagi, semua komputer terdampak.',48),
cp(2,'SPD-20261115-002',1,2,2,'Printer HP LaserJet','Ruang Administrasi',1,5,4,'Printer tidak mau mencetak, lampu error menyala.',30),
cp(3,'SPD-20261117-003',2,2,5,'Pesawat HT Pos Jaga','Pos Jaga Utama',3,0,null,'HT tidak dapat terhubung ke repeater.',3)];
return{seq:4,cats,ref:3,satkers:[{id:1,name:'Ditreskrimum',contact:'0274-000101'},{id:2,name:'Ditlantas',contact:'0274-000102'},{id:3,name:'Biro Logistik',contact:'0274-000103'},{id:4,name:'Bid Humas',contact:'0274-000104'}],
users:[u(1,'Admin Bid TIK','admin@nyobaaja.test','A'),u(2,'Budi Santoso','satker@nyobaaja.test','S',{satker:1}),u(3,'Teknisi Andi','teknisi@nyobaaja.test','T'),u(4,'Teknisi Sari','teknisi2@nyobaaja.test','T')],
complaints,hist:[{cid:1,st:0,by:2,t:d(48),note:'Pengaduan dibuat'},{cid:1,st:2,by:1,t:d(47),note:'Diverifikasi dan ditugaskan ke Teknisi Andi'},{cid:1,st:3,by:3,t:d(40),note:'Pengecekan perangkat dimulai'},
{cid:2,st:0,by:2,t:d(30),note:'Pengaduan dibuat'},{cid:2,st:5,by:4,t:d(6),note:'Kertas macet dibersihkan, printer normal'},{cid:3,st:0,by:2,t:d(3),note:'Pengaduan dibuat'}],
chat:[{cid:1,uid:3,t:d(39),text:'Selamat pagi, saya cek router sekarang ya.'},{cid:1,uid:2,t:d(38),text:'Baik Pak, ditunggu.'}],
notifs:[{id:1,uid:1,t:d(3),text:'Pengaduan baru SPD-20261117-003 (Kritis)',cid:3,read:0}],notes:[{cid:1,uid:3,t:d(39),text:'Firmware router perlu diperbarui; kabel uplink diperiksa.'}]}}
const load=()=>{try{return JSON.parse(localStorage.getItem(K)||'null')}catch(e){return null}};
const sync=()=>{db=load()||db};/* muat ulang data terbaru sebelum menulis, agar tab lain tidak tertimpa */
let lastKey='',lastUser,toastT,seen={},db=load()||seed(),route=(location.hash||'').slice(2)||'dash',me=null,F={q:'',s:''},AF={days:'all',scope:'all'},draft=null,ai={m:[],cat:null,state:0};
function save(){try{localStorage.setItem(K,JSON.stringify(db))}catch(e){toast('Penyimpanan penuh. Hapus lampiran lama.')}}save();
const uid=sessionStorage.getItem('sipanda_u');if(uid)me=db.users.find(x=>x.id==uid);
const U=i=>db.users.find(x=>x.id==i)||{name:'-'},SK=i=>(db.satkers.find(x=>x.id==i)||{name:'-'}).name,CT=i=>i?(db.cats.find(x=>x.id==i)||{name:'Belum dikategorikan'}).name:'Belum dikategorikan';
const badge=s=>`<span class="badge" style="background:${SC[s]}">${SL[s]}</span>`,pri=p=>`<span class="badge${p==3?' crit':''}" style="background:${PC[p]}">${PL[p]}</span>`;
function go(p){route=p;try{if(location.hash!=='#/'+p)history.pushState(null,'','#/'+p)}catch(e){}render();scrollTo(0,0)}
function toast(t){const e=q('#toast');e.textContent=t;e.classList.remove('show');void e.offsetWidth;e.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('show'),2800)}
const cnt=n=>`<span class="cnt"> (${n})</span>`;
function countUp(el){const to=+el.textContent;if(!(to>0)||matchMedia('(prefers-reduced-motion:reduce)').matches)return;const t0=performance.now(),D=650;el.textContent='0';
const st=t=>{const k=Math.min(1,(t-t0)/D);el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st);setTimeout(()=>{el.textContent=to},D+150)}
function navCount(){const b=q('[data-r=notifs]');if(!b||!me)return;const un=db.notifs.filter(n=>n.uid==me.id&&!n.read).length,cur=+((b.textContent.match(/\((\d+)\)/)||[])[1]||0);if(cur!=un)b.innerHTML='Notifikasi'+(un?cnt(un):'')}
const nid=a=>a.reduce((m,x)=>Math.max(m,x.id||0),0)+1;
function notify(u,text,cid){if(u)db.notifs.push({id:nid(db.notifs),uid:u,t:now(),text,cid,read:0})}
const admins=()=>db.users.filter(x=>x.role=='A').map(x=>x.id);
function log(c,st,note){c.st=st;c.upd=now();db.hist.push({cid:c.id,st,by:me.id,t:now(),note})}
const vis=c=>me.role=='A'||(me.role=='S'&&c.sat==me.satker)||(me.role=='T'&&c.tech==me.id);
const mine=()=>db.complaints.filter(vis).sort((a,b)=>b.t.localeCompare(a.t)||b.id-a.id);
const rf=f=>new Promise((ok,no)=>{if(!f||!f.size)return ok(null);if(!/^(image\/(png|jpe?g)|application\/pdf)$/.test(f.type))return no('Hanya berkas PNG, JPG, atau PDF');if(f.size>3e5)return no('Ukuran berkas maksimal 300 KB');const r=new FileReader();r.onload=()=>ok({name:f.name,data:r.result});r.onerror=()=>no('Gagal membaca berkas');r.readAsDataURL(f)});
const lock=e=>{const b=e.target.querySelector('button');if(!b||b.disabled)return null;b.disabled=true;return b};/* cegah kirim ganda */
const att=f=>f?`<a href="${esc(f.data)}" download="${esc(f.name)}">Lampiran: ${esc(f.name)}</a>`:'';
// ---------- auth ----------
function loginView(){return`<div class="login"><div class="card"><h1>SIPANDA</h1><p style="color:var(--g);margin-top:-8px">Sistem Informasi Pengaduan dan Layanan Teknis</p>
<form onsubmit="doLogin(event)"><label for="em">Email</label><input id="em" type="email" required autocomplete="username"><label for="pw">Kata sandi</label><input id="pw" type="password" required autocomplete="current-password"><p><button style="width:100%">Masuk</button></p></form></div>
<div class="card"><h3>Akun demo (sandi: demo123)</h3><div class="row"><button class="s" onclick="demo('admin')">Admin</button><button class="s" onclick="demo('satker')">Satker</button><button class="s" onclick="demo('teknisi')">Teknisi</button></div></div></div>`}
function demo(r){q('#em').value=r+'@nyobaaja.test';q('#pw').value='demo123';doLogin({preventDefault(){}})}
function doLogin(e){e.preventDefault();sync();const u=db.users.find(x=>x.email==q('#em').value.trim().toLowerCase()&&x.pw==q('#pw').value);if(!u)return toast('Email atau kata sandi salah');me=u;sessionStorage.setItem('sipanda_u',u.id);go('dash')}
function logout(){me=null;sessionStorage.removeItem('sipanda_u');route='dash';try{history.replaceState(null,'','#')}catch(e){}render()}
// ---------- dashboard ----------
const SF={'Total pengaduan':[0,8],'Tugas ditugaskan':[0,8],'Pengaduan baru':[0,0],'Sedang diproses':[1,4],'Selesai':[5,6],'Kritis aktif':'c','Menunggu dikerjakan':[2,2],'Sedang dikerjakan':[3,4]},SR={'Satker':'satkers','Teknisi':'techs'};
const lst=()=>me.role=='S'?'history':'complaints';
const stat=(n,l)=>{const b=`<b>${n}</b><span>${l}</span>`;if(SR[l])return`<button type="button" class="card stat" onclick="go('${SR[l]}')">${b}</button>`;return`<button type="button" class="card stat" onclick="F={q:'',s:0,r:SF['${l}']};go(lst())">${b}</button>`};
function bars(items){const m=Math.max(1,...items.map(i=>i[1]));return items.map(i=>`<div class="br"><span>${esc(i[0])}</span><div><div class="bar" style="width:${i[1]/m*100}%"></div></div><b>${i[1]}</b></div>`).join('')}
function dash(){const L=mine(),n=(f)=>L.filter(f).length;let s='';
if(me.role=='S')s=stat(L.length,'Total pengaduan')+stat(n(c=>c.st>=1&&c.st<=4),'Sedang diproses')+stat(n(c=>c.st==5||c.st==6),'Selesai');
if(me.role=='A')s=stat(L.length,'Total pengaduan')+stat(n(c=>c.st==0),'Pengaduan baru')+stat(n(c=>c.st>=1&&c.st<=4),'Sedang diproses')+stat(n(c=>c.st==5||c.st==6),'Selesai')+stat(n(c=>c.pr==3&&c.st<5),'Kritis aktif')+stat(db.satkers.length,'Satker')+stat(db.users.filter(x=>x.role=='T').length,'Teknisi');
if(me.role=='T')s=stat(L.length,'Tugas ditugaskan')+stat(n(c=>c.st==2),'Menunggu dikerjakan')+stat(n(c=>c.st==3||c.st==4),'Sedang dikerjakan')+stat(n(c=>c.st>=5&&c.st<=6),'Selesai');
let ex='';if(me.role=='A')ex=`<div class="two"><div class="card"><h3>Pengaduan per status</h3>${bars(SL.map((x,i)=>[x,L.filter(c=>c.st==i).length]))}</div><div class="card"><h3>Distribusi kategori</h3>${bars(db.cats.map(c=>[c.name,L.filter(x=>x.cat==c.id).length]))}</div></div>`;
if(me.role=='A'||me.role=='T'){const an=analyzeProblems(db.complaints),tc=an.byCat[0],tl=an.byLoc[0],td=an.byDev[0];ex+=`<div class="card rec-card"><div class="row" style="justify-content:space-between;align-items:center"><div><h3 style="margin-bottom:4px">Sorotan Analisis Masalah</h3><div style="font-size:13px;color:var(--g)">${an.total?`Terbanyak: <b>${esc(tc?tc.name:'-')}</b> (${tc?tc.count:0} tiket)${tl?` · Lokasi tersering: <b>${esc(tl.name)}</b> (${tl.count}x)`:''}${td?` · Perangkat: <b>${esc(td.name)}</b> (${td.count}x)`:''}`:'Belum ada data untuk dianalisis.'}</div>${an.recs[0]?`<p style="margin:6px 0 0;font-size:13px"><b>Saran teknisi:</b> ${esc(an.recs[0].detail)}</p>`:''}</div><button class="s" onclick="go('analysis')">Buka Analisis Lengkap</button></div></div>`}
let rows=me.role=='T'?L.filter(c=>c.st<5).sort((a,b)=>b.pr-a.pr):L;
return`<h1>Dasbor ${RL[me.role]}</h1>${me.role=='S'?'<p><button onclick="go(\'new\')">Buat Pengaduan</button></p>':''}<div class="grid">${s}</div>${ex}<div class="card"><h3>${me.role=='T'?'Tugas berdasarkan prioritas':'Aktivitas pengaduan terbaru'}</h3>${tbl(rows.slice(0,6))}</div>`}
function tbl(L){if(!L.length)return'<div class="empty">Belum ada pengaduan.</div>';return`<div class="wrap"><table><tr><th>Tiket</th><th>Tanggal</th>${me.role=='A'?'<th>Satker</th>':''}<th>Kategori</th><th>Prioritas</th><th>Status</th><th></th></tr>${L.map(c=>`<tr><td>${c.no}</td><td>${fd(c.t)}</td>${me.role=='A'?`<td>${esc(SK(c.sat))}</td>`:''}<td>${esc(CT(c.cat))}</td><td>${pri(c.pr)}</td><td>${badge(c.st)}</td><td><button class="s sm" onclick="go('c/${c.id}')">Detail</button></td></tr>`).join('')}</table></div>`}
function list(){const rg=F.r,L=mine().filter(c=>(!F.s||c.st==F.s-1)&&(!rg||(rg=='c'?c.pr==3&&c.st<5:c.st>=rg[0]&&c.st<=rg[1]))&&(!F.q||(c.no+(c.dev||'')+(c.loc||'')+(c.desc||'')+(c.rep||'')).toLowerCase().includes(F.q.toLowerCase())));
if(F.o=='old')L.reverse();if(F.o=='pr')L.sort((a,b)=>b.pr-a.pr);if(F.o=='st')L.sort((a,b)=>a.st-b.st);
return`<h1>${me.role=='A'?'Kelola Pengaduan':me.role=='T'?'Tugas Saya':'Riwayat Pengaduan'}</h1><div class="card"><form class="row" onsubmit="event.preventDefault();F={q:q('#fq').value,s:+q('#fs').value,o:q('#fo').value};render()"><input id="fq" placeholder="Cari tiket, perangkat, lokasi, pelapor" value="${esc(F.q)}"><select id="fs"><option value="0">Semua status</option>${SL.map((x,i)=>`<option value="${i+1}" ${F.s==i+1?'selected':''}>${x}</option>`).join('')}</select><select id="fo">${[['new','Terbaru'],['old','Terlama'],['pr','Prioritas tertinggi'],['st','Status']].map(o=>`<option value="${o[0]}" ${F.o==o[0]?'selected':''}>${o[1]}</option>`).join('')}</select><button>Terapkan</button><button type="button" class="s" onclick="F={q:'',s:0};render()">Reset</button></form>${rg?'<p style="color:var(--g)">Filter dari dasbor aktif. Tekan Reset untuk menghapus.</p>':''}</div><div class="card">${tbl(L)}</div>`}
// ---------- new complaint ----------
function newC(){const d=draft||{};draft=null;const sat=me.role=='S'?`<input type="text" value="${esc(SK(me.satker))}" readonly required><input type="hidden" name="sat" value="${me.satker||''}">`:`<select name="sat" required><option value="">-- Pilih satker --</option>${db.satkers.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>`;
return`<h1>Buat Pengaduan</h1><form class="card" onsubmit="submitC(event)"><div class="hint"><b>Petunjuk pengisian:</b> Kolom bertanda <span class="tag-req">Wajib</span> (<b>Nama</b>, <b>Satker</b>, <b>Lokasi</b>, dan <b>Nomor HP</b>) harus diisi. Kolom bertanda <span class="tag-opt">Opsional</span> boleh dikosongkan.</div>
<h3 class="fsec">Data Wajib</h3>
<div class="two">
<div><label>Nama pelapor <span class="tag-req">Wajib</span></label><input name="rep" required maxlength="80" placeholder="Nama lengkap pelapor" value="${esc(me.name)}"></div>
<div><label>Satker <span class="tag-req">Wajib</span></label>${sat}</div>
<div><label>Lokasi <span class="tag-req">Wajib</span></label><input name="loc" required maxlength="80" placeholder="Contoh: Ruang Server Lt. 2 / Pos Jaga"></div>
<div><label>Nomor HP (Telepon/WA) <span class="tag-req">Wajib</span></label><input name="phone" required pattern="[0-9+ \\-]{6,}" title="Minimal 6 digit angka" placeholder="Contoh: 081234567890" value="${esc(me.phone)}"></div>
</div>
<h3 class="fsec">Detail Tambahan <span class="tag-opt">Opsional</span></h3>
<div class="two">
<div><label>Kategori <span class="tag-opt">Opsional</span></label><select name="cat"><option value="">-- Pilih kategori (opsional) --</option>${db.cats.map(c=>`<option value="${c.id}" ${d.cat==c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
<div><label>Nama perangkat <span class="tag-opt">Opsional</span></label><input name="dev" maxlength="80" placeholder="Contoh: Printer HP / Switch Lt. 2"></div>
<div><label>Prioritas <span class="tag-opt">Opsional</span></label><select name="pr">${PL.map((p,i)=>`<option value="${i}" ${i==1?'selected':''}>${p}${i==1?' (default)':''}</option>`).join('')}</select></div>
<div><label>Lampiran (PNG/JPG/PDF, maks 300 KB) <span class="tag-opt">Opsional</span></label><input type="file" name="file" accept=".png,.jpg,.jpeg,.pdf"></div>
</div>
<label>Uraian masalah <span class="tag-opt">Opsional</span></label><textarea name="desc" rows="4" maxlength="2000" placeholder="Jelaskan gejala atau detail masalah jika ada (opsional)">${esc(d.desc||'')}</textarea><p class="row"><button>Kirim pengaduan</button><span style="color:var(--g)">Nomor tiket dibuat otomatis. Waktu: ${fd(now())}</span></p></form>`}
async function submitC(e){e.preventDefault();const b=lock(e);if(!b)return;const f=new FormData(e.target);
const rep=(f.get('rep')||'').trim(),sat=me.role=='S'?me.satker:+f.get('sat'),loc=(f.get('loc')||'').trim(),phone=(f.get('phone')||'').trim();
if(!rep||!sat||!loc||!phone){b.disabled=false;return toast('Nama, Satker, Lokasi, dan Nomor HP wajib diisi')}
if(!/^[0-9+ \-]{6,}$/.test(phone)){b.disabled=false;return toast('Nomor HP minimal 6 digit angka')}
let file;try{file=await rf(f.get('file'))}catch(x){b.disabled=false;return toast(x)}
sync();const id=nid(db.complaints),dt=now(),D=new Date(),ymd=''+D.getFullYear()+String(D.getMonth()+1).padStart(2,'0')+String(D.getDate()).padStart(2,'0'),no=`SPD-${ymd}-${String(db.seq++).padStart(3,'0')}`;
const prVal=f.get('pr');
const c={id,no,sat,by:me.id,rep,phone,cat:f.get('cat')?+f.get('cat'):null,dev:(f.get('dev')||'').trim(),loc,pr:prVal===''||prVal===null?1:+prVal,st:0,tech:null,desc:(f.get('desc')||'').trim(),t:dt,upd:dt,files:file?[file]:[]};
db.complaints.push(c);db.hist.push({cid:id,st:0,by:me.id,t:dt,note:'Pengaduan dibuat'});admins().forEach(a=>notify(a,`Pengaduan baru ${no} (${PL[c.pr]})`,id));save();toast('Pengaduan terkirim: '+no);go('c/'+id)}
// ---------- detail / tracking ----------
function msgsHtml(cid){const M=db.chat.filter(m=>m.cid==cid),pv=seen[cid];seen[cid]=M.length;if(!M.length)return'<div class="empty">Belum ada pesan. Mulai percakapan.</div>';return M.map((m,i)=>`<div class="m ${m.uid==me.id?'me':''}${pv!==undefined&&i>=pv?' pop':''}"><small>${esc(U(m.uid).name)} (${RL[U(m.uid).role]||''}) - ${fd(m.t)}</small>${esc(m.text)}${m.file?'<br>'+att(m.file):''}</div>`).join('')}
function chatPanel(c){return`<div class="card"><h3>Chat tiket ${c.no}</h3><div class="msgs" id="msgs" data-c="${c.id}" data-n="${db.chat.filter(m=>m.cid==c.id).length}">${msgsHtml(c.id)}</div><form class="row" onsubmit="sendMsg(event,${c.id})"><input name="t" placeholder="Tulis pesan" required maxlength="500"><input type="file" name="f" accept=".png,.jpg,.jpeg,.pdf" style="max-width:200px"><button>Kirim</button></form></div>`}
async function sendMsg(e,id){e.preventDefault();const b=lock(e);if(!b)return;const f=new FormData(e.target);let file;try{file=await rf(f.get('f'))}catch(x){b.disabled=false;return toast(x)}
sync();const c=db.complaints.find(x=>x.id==id);if(!c||!vis(c)){b.disabled=false;return}db.chat.push({cid:id,uid:me.id,t:now(),text:f.get('t').trim(),file});[...new Set([c.by,c.tech,...admins()])].filter(u=>u&&u!=me.id).forEach(u=>notify(u,`Pesan baru di ${c.no}`,id));save();render()}
function timeline(id){return`<div class="tl">${db.hist.filter(h=>h.cid==id).map(h=>`<div>${badge(h.st)}<br>${esc(h.note||'')}<br><small>${fd(h.t)} oleh ${esc(U(h.by).name)}</small></div>`).join('')}</div>`}
function detail(id){const c=db.complaints.find(x=>x.id==id);if(!c||!vis(c))return'<div class="card empty">Pengaduan tidak ditemukan atau Anda tidak memiliki akses.</div>';
let act='';const T=db.users.filter(x=>x.role=='T');
if(me.role=='A')act=`<div class="row"><select id="ns">${SL.map((x,i)=>`<option value="${i}" ${c.st==i?'selected':''}>${x}</option>`).join('')}</select><select id="nt"><option value="0">Pilih teknisi</option>${T.map(t=>`<option value="${t.id}" ${c.tech==t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></div><div class="row" style="margin-top:8px"><input id="nn" placeholder="Catatan perubahan"><button onclick="setSt(${c.id})">Simpan</button></div>`;
if(me.role=='T'&&c.st<6)act=`<div class="row"><select id="ns">${[3,4,5].map(i=>`<option value="${i}" ${c.st==i?'selected':''}>${SL[i]}</option>`).join('')}</select><input id="nn" placeholder="Catatan progres"><button onclick="setSt(${c.id})">Perbarui progres</button></div>`;
if(me.role=='S'&&(c.st==4||c.st==5))act=`<div class="row"><button onclick="confirmC(${c.id},1)">Konfirmasi selesai dan tutup</button><button class="r" onclick="confirmC(${c.id},0)">Masalah belum selesai</button></div>`;
const notes=me.role!='S'?`<div class="card"><h3>Catatan teknis</h3>${db.notes.filter(n=>n.cid==c.id).map(n=>`<p><b>${esc(U(n.uid).name)}</b> <small>${fd(n.t)}</small><br>${esc(n.text)}<br>${att(n.file)}</p>`).join('')||'<div class="empty">Belum ada catatan.</div>'}<form onsubmit="addNote(event,${c.id})"><textarea name="t" rows="2" required placeholder="Catatan teknis"></textarea><div class="row" style="margin-top:8px"><input type="file" name="f" accept=".png,.jpg,.jpeg,.pdf"><button>Tambah catatan</button></div></form></div>`:'';
return`<h1>Tiket ${c.no}</h1><div class="two"><div class="card"><h3>Detail</h3><p>${badge(c.st)} ${pri(c.pr)}</p><p><b>Satker:</b> ${esc(SK(c.sat))}<br><b>Pelapor:</b> ${esc(c.rep)} (${esc(c.phone)})<br><b>Kategori:</b> ${esc(CT(c.cat))}<br><b>Perangkat:</b> ${c.dev?esc(c.dev):'<span style="color:var(--g)">Tidak disebutkan</span>'}<br><b>Lokasi:</b> ${esc(c.loc)}<br><b>Teknisi:</b> ${c.tech?esc(U(c.tech).name):'Belum ditugaskan'}<br><b>Dibuat:</b> ${fd(c.t)}</p><p>${c.desc?esc(c.desc):'<span style="color:var(--g)"><i>Tidak ada uraian tambahan.</i></span>'}</p>${c.files.map(att).join('<br>')}${act?'<hr>'+act:''}</div><div class="card"><h3>Linimasa status</h3>${timeline(c.id)}</div></div>${notes}${chatPanel(c)}`}
function setSt(id){sync();const c=db.complaints.find(x=>x.id==id);if(!c||!vis(c)||me.role=='S')return;let s=+q('#ns').value;const t=q('#nt')?+q('#nt').value:c.tech,n=q('#nn').value.trim();let note=n;
if(me.role=='T'&&(c.st>=6||![3,4,5].includes(s)))return toast('Status tidak dapat diubah');
if(s>=2&&s<=5&&!(t||c.tech))return toast('Pilih teknisi terlebih dahulu');
if(t&&t!=c.tech){if(c.tech)notify(c.tech,`Tugas ${c.no} dialihkan ke teknisi lain`,id);c.tech=t;notify(t,`Anda ditugaskan pada ${c.no}`,id);if(s<2)s=2;note=(n?n+'. ':'')+'Ditugaskan ke '+U(t).name}
if(s==c.st&&!note)return toast('Tidak ada perubahan');log(c,s,note||'Status diperbarui');notify(c.by,`Status ${c.no}: ${SL[s]}`,id);if(me.role=='T')admins().forEach(a=>notify(a,`Status ${c.no}: ${SL[s]}`,id));save();toast('Tersimpan');render()}
function confirmC(id,ok){sync();const c=db.complaints.find(x=>x.id==id);if(!c||me.role!='S'||!vis(c)||(c.st!=4&&c.st!=5))return;log(c,ok?6:3,ok?'Pengguna mengonfirmasi masalah selesai':'Pengguna menyatakan masalah belum selesai');notify(c.tech,`Konfirmasi pengguna untuk ${c.no}`,id);save();render()}
async function addNote(e,id){e.preventDefault();const b=lock(e);if(!b)return;const f=new FormData(e.target);let file;try{file=await rf(f.get('f'))}catch(x){b.disabled=false;return toast(x)}sync();db.notes.push({cid:id,uid:me.id,t:now(),text:f.get('t').trim(),file});save();render()}
function track(){const no=(F.tk||'').trim().toUpperCase(),c=db.complaints.find(x=>x.no==no);return`<h1>Lacak Tiket</h1><div class="card"><form class="row" onsubmit="event.preventDefault();F.tk=q('#tk').value;render()"><input id="tk" placeholder="Contoh: SPD-20261110-001" value="${esc(F.tk||'')}"><button>Lacak</button></form></div>${!no?'':c&&vis(c)?`<div class="card"><h3>${c.no} ${badge(c.st)}</h3>${timeline(c.id)}<p><button class="s" onclick="go('c/${c.id}')">Buka detail</button></p></div>`:'<div class="card empty">Tiket tidak ditemukan.</div>'}`}
function chat(a){if(a){const c=db.complaints.find(x=>x.id==a);return c&&vis(c)?`<h1>Chat</h1><p class="row"><button class="s" onclick="go('chat')">Kembali ke daftar</button><button class="s" onclick="go('c/${c.id}')">Detail tiket</button></p>${chatPanel(c)}`:'<div class="card empty">Chat tidak tersedia.</div>'}
const L=mine();return`<h1>Chat Tiket</h1><div class="card">${L.length?L.map(c=>`<p><button class="lk" onclick="go('chat/${c.id}')">${c.no}</button> ${badge(c.st)} ${esc(c.dev||c.loc||'-')} <small style="color:var(--g)">${db.chat.filter(m=>m.cid==c.id).length} pesan</small></p>`).join(''):'<div class="empty">Belum ada tiket untuk dichat.</div>'}</div>`}
// ---------- AI (rule-based) ----------
const TOP=[{c:1,n:'Komputer tidak menyala / lambat',k:['mati','menyala','nyala','booting','komputer','laptop','pc','layar'],s:['Pastikan kabel daya terpasang kuat dan stop kontak berfungsi (coba colokan lain).','Lepas semua perangkat USB, lalu tekan tombol power 5 detik dan nyalakan ulang.','Periksa kabel monitor dan pastikan sumber input monitor benar.','Jika terdengar bunyi beep atau muncul pesan error, catat pesan tersebut.']},
{c:2,n:'Printer bermasalah',k:['printer','cetak','print'],s:['Cek lampu printer, kertas macet, dan sisa tinta/toner.','Matikan printer 30 detik lalu nyalakan lagi.','Pastikan printer terpilih sebagai default dan statusnya tidak Offline.','Hapus antrean cetak, lalu coba cetak halaman uji.']},
{c:3,n:'Internet lambat / terputus',k:['internet','lambat','lemot','wifi','koneksi','putus'],s:['Cek apakah perangkat lain juga lambat (masalah umum atau perangkat sendiri).','Matikan lalu nyalakan modem/router, tunggu 2 menit.','Sambungkan ulang ke jaringan yang benar (kabel atau Wi-Fi).','Tutup unduhan besar atau aplikasi yang memakai bandwidth.']},
{c:4,n:'Kabel LAN terputus',k:['lan','kabel','jaringan','switch','ethernet'],s:['Cek kabel LAN terpasang kuat di komputer dan di switch/wall plate.','Perhatikan lampu port LAN; jika mati, coba kabel atau port lain.','Nonaktifkan lalu aktifkan kembali adapter jaringan di pengaturan komputer.','Pastikan alamat IP didapat otomatis (DHCP).']},
{c:5,n:'Perangkat komunikasi (radio/HT/telepon)',k:['radio','ht','telepon','komunikasi','pabx','pesawat'],s:['Periksa baterai terisi dan antena terpasang.','Pastikan kanal/frekuensi sesuai ketentuan satuan.','Pindah ke area terbuka lalu uji kirim-terima.','Untuk telepon kantor, cek kabel dan nada sambung.']},
{c:7,n:'Aplikasi / perangkat lunak error',k:['aplikasi','software','error','hang','windows','program'],s:['Catat pesan error lalu tutup aplikasi sepenuhnya.','Buka ulang aplikasi; jika masih gagal, restart komputer.','Pastikan ruang penyimpanan masih cukup.','Coba login dengan akun lain atau di komputer lain untuk membandingkan.']}];
const aiSay=t=>ai.m.push({b:1,t});
function aiMatch(l){const w=l.split(/[^a-z0-9]+/).filter(Boolean);let best=-1,bs=0;TOP.forEach((T,i)=>{const n=T.k.filter(k=>k.length<=3?w.includes(k):l.includes(k)).length;if(n>bs){bs=n;best=i}});return best}
function aiPick(i){const T=TOP[i];ai.cat=T;ai.state=1;ai.m.push({b:0,t:T.n});aiSay('Silakan coba langkah berikut:\n'+T.s.map((x,j)=>`${j+1}. ${x}`).join('\n')+'\n\nApakah masalah sudah teratasi?');render()}
function aiSend(e){e.preventDefault();const v=q('#ai').value.trim();if(!v)return;ai.m.push({b:0,t:v});const l=v.toLowerCase(),i=aiMatch(l);ai.desc=(ai.desc?ai.desc+' ':'')+v;if(i<0){aiSay('Saya belum mengenali masalahnya. Pilih salah satu topik di bawah atau jelaskan dengan kata kunci lain. Asisten ini berbasis aturan, bukan AI eksternal.');render()}else aiPick(i)}
function aiRes(ok){ai.m.push({b:0,t:ok?'Sudah teratasi':'Belum teratasi'});if(ok){aiSay('Senang masalah sudah selesai. Anda dapat mengakhiri sesi ini.');ai.state=2}else{aiSay('Maaf, solusi awal belum berhasil. Anda dapat meneruskan masalah ini ke tim teknisi.');ai.state=3}render()}
function aiEsc(){draft={cat:ai.cat?ai.cat.c:9,desc:`[Troubleshooting mandiri gagal] ${ai.desc||ai.cat.n}`};ai={m:[],cat:null,state:0};go('new')}
function aiView(){const st=ai.state;return`<h1>Asisten Troubleshooting</h1><div class="card"><p style="color:var(--g);margin-top:0">Asisten berbasis aturan (tanpa AI eksternal) dengan pertanyaan dan jawaban yang sudah ditentukan.</p><div class="msgs" style="height:340px">${ai.m.length?ai.m.map(m=>`<div class="m ${m.b?'':'me'}"><small>${m.b?'Asisten':'Anda'}</small>${esc(m.t).replace(/\n/g,'<br>')}</div>`).join(''):'<div class="empty">Jelaskan masalah Anda atau pilih topik.</div>'}</div>
${st==1?'<div class="row"><button onclick="aiRes(1)">Sudah teratasi</button><button class="r" onclick="aiRes(0)">Belum teratasi</button></div>':''}${st==3?'<div class="row"><button onclick="aiEsc()">Teruskan ke teknisi</button></div>':''}${st==2?'<div class="row"><button onclick="ai={m:[],cat:null,state:0};render()">Selesai</button></div>':''}
${st==0?`<div class="row" style="margin-bottom:8px">${TOP.map((t,i)=>`<button class="s" onclick="aiPick(${i})">${t.n}</button>`).join('')}</div><form class="row" onsubmit="aiSend(event)"><input id="ai" placeholder="Contoh: printer tidak mau mencetak" maxlength="200"><button>Kirim</button></form>`:''}</div>`}
// ---------- admin pages ----------
function techs(){const T=db.users.filter(x=>x.role=='T');return`<h1>Kelola Teknisi</h1><div class="card wrap"><table><tr><th>Nama</th><th>Email</th><th>Tugas aktif</th><th>Selesai</th><th></th></tr>${T.map(t=>{const L=db.complaints.filter(c=>c.tech==t.id);return`<tr><td>${esc(t.name)}</td><td>${esc(t.email)}</td><td>${L.filter(c=>c.st>=2&&c.st<5).length}</td><td>${L.filter(c=>c.st>=5&&c.st<8&&c.st!=7).length}</td><td><button class="r" onclick="delU(${t.id})">Hapus</button></td></tr>`}).join('')}</table></div>${userForm('T')}`}
function satkers(){const S=db.users.filter(x=>x.role=='S');return`<h1>Kelola Satker</h1><div class="card wrap"><h3>Daftar Satker</h3><table><tr><th>Nama</th><th>Kontak</th><th>Pengaduan</th><th></th></tr>${db.satkers.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.contact)}</td><td>${db.complaints.filter(c=>c.sat==s.id).length}</td><td><button class="r" onclick="delS(${s.id})">Hapus</button></td></tr>`).join('')}</table>
<form class="row" style="margin-top:10px" onsubmit="addS(event)"><input name="n" placeholder="Nama satker" required><input name="c" placeholder="Kontak" required><button>Tambah satker</button></form></div><div class="card wrap"><h3>Akun Satker</h3><table><tr><th>Nama</th><th>Email</th><th>Satker</th><th></th></tr>${S.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(SK(u.satker))}</td><td><button class="r" onclick="delU(${u.id})">Hapus</button></td></tr>`).join('')}</table></div>${userForm('S')}`}
const userForm=r=>`<form class="card" onsubmit="addU(event,'${r}')"><h3>Tambah akun ${r=='T'?'teknisi':'satker'}</h3><div class="two"><input name="n" placeholder="Nama lengkap" required><input name="e" type="email" placeholder="Email" required><input name="p" type="password" placeholder="Kata sandi (min. 6 karakter)" minlength="6" required>${r=='S'?`<select name="s">${db.satkers.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>`:''}</div><p><button>Tambah akun</button></p></form>`;
function addU(e,r){e.preventDefault();sync();const f=new FormData(e.target),em=f.get('e').trim().toLowerCase();if(db.users.some(u=>u.email==em))return toast('Email sudah terdaftar');db.users.push({id:nid(db.users),name:f.get('n').trim(),email:em,pw:f.get('p'),role:r,phone:'',satker:r=='S'?+f.get('s'):undefined});save();toast('Akun ditambahkan');render()}
function delU(id){sync();const u=U(id);if(db.complaints.some(c=>c.by==id||c.tech==id))return toast('Akun masih terkait pengaduan, tidak dapat dihapus');if(confirm('Hapus akun '+u.name+'?')){db.users=db.users.filter(x=>x.id!=id);save();render()}}
function addS(e){e.preventDefault();sync();const f=new FormData(e.target),n=f.get('n').trim();if(!n)return;if(db.satkers.some(x=>x.name.toLowerCase()==n.toLowerCase()))return toast('Nama satker sudah ada');db.satkers.push({id:nid(db.satkers),name:n,contact:f.get('c').trim()});save();toast('Satker ditambahkan');render()}
function delS(id){sync();if(db.complaints.some(c=>c.sat==id)||db.users.some(u=>u.satker==id))return toast('Satker masih dipakai, tidak dapat dihapus');db.satkers=db.satkers.filter(s=>s.id!=id);save();render()}
const TECH_ADVICE=[
  {k:['komputer','laptop'],t:'Jadwalkan pemeliharaan berkala (bersihkan debu, cek SSD/RAM, update OS) dan siapkan unit cadangan.'},
  {k:['printer'],t:'Siapkan stok tinta/toner dan roller cadangan, serta berikan panduan pencegahan paper jam ke satker.'},
  {k:['internet'],t:'Audit stabilitas router/access point dan beban bandwidth pada jam sibuk; siapkan jalur cadangan.'},
  {k:['lan','jaringan'],t:'Periksa kualitas kabel UTP/RJ45 dan port switch secara menyeluruh; siapkan kabel patch dan switch cadangan.'},
  {k:['komunikasi'],t:'Lakukan pengecekan rutin baterai, antena HT/radio, dan repeater serta sediakan baterai cadangan.'},
  {k:['cctv'],t:'Periksa berkala adaptor daya, konektor kamera, serta kapasitas penyimpanan NVR/DVR.'},
  {k:['aplikasi','perangkat lunak'],t:'Kumpulkan pola error yang berulang untuk perbaikan permanen bersama pengembang dan susun FAQ pengguna.'},
  {k:['server'],t:'Pantau beban CPU/RAM/disk, uji UPS dan jadwal backup rutin untuk mencegah downtime.'}
];
const STOPWORDS=new Set(['yang','dan','di','ke','dari','tidak','ada','untuk','dengan','ini','itu','bisa','sudah','belum','pada','juga','saat','mau','akan','atau','karena','dalam','sangat','lagi','hanya','semua','dapat','telah','sejak']);
function groupBy(items,keyFn){
  const m=new Map();
  for(const c of items){
    const raw=keyFn(c);if(!raw)continue;
    const k=raw.toLowerCase();
    const g=m.get(k)||{name:raw,count:0,active:0,urgent:0,done:0};
    g.count++;if(c.st<5)g.active++;if(c.pr>=2&&c.st<5)g.urgent++;if(c.st==5||c.st==6)g.done++;
    m.set(k,g);
  }
  return [...m.values()].sort((a,b)=>b.count-a.count||b.active-a.active||a.name.localeCompare(b.name));
}
function adviceFor(catName){
  const l=String(catName||'').toLowerCase();
  const hit=TECH_ADVICE.find(x=>x.k.some(w=>l.includes(w)));
  return hit?hit.t:'Dokumentasikan akar masalah dan langkah perbaikan yang berhasil agar penanganan kasus serupa ke depan lebih cepat.';
}
function analyzeProblems(list){
  const total=list.length,open=list.filter(c=>c.st<5).length,resolved=list.filter(c=>c.st==5||c.st==6).length,urgentOpen=list.filter(c=>c.pr>=2&&c.st<5).length;
  const byCat=groupBy(list,c=>CT(c.cat)).map(x=>({...x,pct:total?Math.round(x.count*100/total):0}));
  const byDev=groupBy(list,c=>(c.dev||'').trim());
  const byLoc=groupBy(list,c=>(c.loc||'').trim());
  const bySat=groupBy(list,c=>SK(c.sat));
  const kwMap=new Map();
  for(const c of list){
    const words=new Set(`${c.dev||''} ${c.desc||''}`.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!STOPWORDS.has(w)));
    for(const w of words)kwMap.set(w,(kwMap.get(w)||0)+1);
  }
  const keywords=[...kwMap.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,8);
  const recs=[];
  if(byCat[0]){
    const c=byCat[0];
    recs.push({tag:'Pencegahan Utama',cls:'#dbeafe',title:`Fokus perbaikan preventif pada kategori "${c.name}"`,detail:`Menyumbang ${c.count} dari ${total} tiket (${c.pct}%). ${adviceFor(c.name)}`});
  }
  if(byLoc[0]&&(byLoc[0].count>=2||total<=3)){
    const l=byLoc[0];
    recs.push({tag:'Audit Lokasi',cls:'#fef3c7',title:`Periksa menyeluruh lokasi "${l.name}"`,detail:`Lokasi ini tercatat ${l.count} kali bermasalah (${l.active} masih aktif). Lakukan inspeksi kelistrikan, jalur jaringan, dan kondisi perangkat di lokasi agar gangguan tidak berulang.`});
  }
  if(byDev[0]&&byDev[0].count>=2){
    const d=byDev[0];
    recs.push({tag:'Evaluasi Aset',cls:'#fed7aa',title:`Evaluasi perangkat "${d.name}"`,detail:`Perangkat ini dilaporkan ${d.count} kali. Pertimbangkan servis menyeluruh, penggantian komponen aus, atau pengajuan peremajaan unit.`});
  }
  const backlog=byCat.find(x=>x.active>=2||x.urgent>=1);
  if(backlog){
    recs.push({tag:'Prioritas Antrean',cls:'#fecaca',title:`Tuntaskan antrean aktif pada "${backlog.name}"`,detail:`Saat ini terdapat ${backlog.active} tiket aktif (${backlog.urgent} prioritas tinggi/kritis). Jadwalkan penanganan lebih dulu agar SLA satker terjaga.`});
  }
  const uncat=byCat.find(x=>x.name=='Belum dikategorikan');
  if(uncat&&uncat.count>0){
    recs.push({tag:'Kelengkapan Data',cls:'#e5e7eb',title:`${uncat.count} tiket belum memiliki kategori`,detail:'Karena kategori bersifat opsional saat pelaporan, teknisi disarankan mencatat kategori akar masalah di catatan teknis agar analisis berikutnya makin akurat.'});
  }
  if(!recs.length&&total>0)recs.push({tag:'Pemantauan',cls:'#bbf7d0',title:'Lanjutkan pemantauan rutin',detail:adviceFor(byCat[0]?.name)});
  return{total,open,resolved,urgentOpen,byCat,byDev,byLoc,bySat,keywords,recs};
}
function analysis(){
  let L=db.complaints.slice();
  if(AF.days!=='all'){const cut=Date.now()-Number(AF.days)*864e5;L=L.filter(c=>new Date(c.t).getTime()>=cut)}
  if(AF.scope==='open')L=L.filter(c=>c.st<5);
  const an=analyzeProblems(L),topC=an.byCat[0],topD=an.byDev[0],topL=an.byLoc[0];
  return`<h1>Analisis Masalah & Rekomendasi Teknisi</h1>
  <div class="card"><form class="row" onsubmit="event.preventDefault();AF={days:q('#ad').value,scope:q('#as').value};render()">
    <div><label style="margin-top:0">Periode</label><select id="ad">${[['all','Semua waktu'],['30','30 hari terakhir'],['7','7 hari terakhir']].map(o=>`<option value="${o[0]}" ${AF.days==o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></div>
    <div><label style="margin-top:0">Lingkup tiket</label><select id="as">${[['all','Semua tiket'],['open','Hanya tiket aktif']].map(o=>`<option value="${o[0]}" ${AF.scope==o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></div>
    <button style="align-self:end">Terapkan</button>
    <button type="button" class="s" style="align-self:end" onclick="AF={days:'all',scope:'all'};render()">Reset</button>
  </form></div>
  <div class="grid">
    <div class="card stat"><b>${an.total}</b><span>Total tiket dianalisis (${an.open} aktif · ${an.resolved} selesai)</span></div>
    <div class="card stat"><b>${topC?topC.count:0}</b><span>Kategori terbanyak: ${esc(topC?topC.name:'-')}${topC?` (${topC.pct}%)`:''}</span></div>
    <div class="card stat"><b>${topD?topD.count:0}</b><span>Perangkat tersering: ${esc(topD?topD.name:'Belum tercatat')}</span></div>
    <div class="card stat"><b>${topL?topL.count:0}</b><span>Lokasi tersering: ${esc(topL?topL.name:'-')}</span></div>
  </div>
  ${!an.total?'<div class="card empty">Belum ada tiket pada filter yang dipilih.</div>':`
  <div class="card rec-card"><h3>Rencana Tindak Lanjut & Pencegahan Teknisi</h3>${an.recs.map(r=>`<div class="rec-item"><span class="badge" style="background:${r.cls}">${r.tag}</span> <b>${esc(r.title)}</b><small>${esc(r.detail)}</small></div>`).join('')}</div>
  <div class="two">
    <div class="card"><h3>Kategori Paling Sering Bermasalah</h3>${an.byCat.length?bars(an.byCat.map(x=>[x.name,x.count])):'<div class="empty">Belum ada data.</div>'}</div>
    <div class="card"><h3>Perangkat Paling Sering Bermasalah</h3>${an.byDev.length?bars(an.byDev.slice(0,8).map(x=>[x.name,x.count])):'<div class="empty">Belum ada nama perangkat yang diisi pelapor.</div>'}</div>
    <div class="card"><h3>Lokasi Paling Sering Bermasalah</h3>${an.byLoc.length?bars(an.byLoc.slice(0,8).map(x=>[x.name,x.count])):'<div class="empty">Belum ada data lokasi.</div>'}</div>
    <div class="card"><h3>Satker dengan Pengaduan Terbanyak</h3>${an.bySat.length?bars(an.bySat.slice(0,8).map(x=>[x.name,x.count])):'<div class="empty">Belum ada data satker.</div>'}</div>
  </div>
  <div class="card wrap"><h3>Ringkasan Masalah per Kategori</h3><table><tr><th>Kategori</th><th>Total</th><th>Aktif</th><th>Tinggi/Kritis Aktif</th><th>Selesai</th><th>Porsi</th></tr>${an.byCat.map(x=>`<tr><td>${esc(x.name)}</td><td><b>${x.count}</b></td><td>${x.active}</td><td>${x.urgent}</td><td>${x.done}</td><td>${x.pct}%</td></tr>`).join('')}</table></div>
  <div class="card"><h3>Kata Kunci Gejala yang Sering Muncul</h3>${an.keywords.length?`<div class="kw-wrap">${an.keywords.map(([w,n])=>`<span class="kw">${esc(w)} (${n})</span>`).join('')}</div>`:'<div class="empty">Belum ada uraian/perangkat untuk diekstrak.</div>'}</div>`}
`;}
function reports(){const L=db.complaints,T=db.users.filter(x=>x.role=='T');return`<h1>Statistik & Laporan</h1><div class="row" style="margin-bottom:12px"><button onclick="csv()">Ekspor CSV</button><button class="s" onclick="print()">Cetak</button><button class="s" onclick="go('analysis')">Buka Analisis Masalah</button></div><div class="two"><div class="card"><h3>Per status</h3>${bars(SL.map((x,i)=>[x,L.filter(c=>c.st==i).length]))}</div><div class="card"><h3>Per kategori</h3>${bars(db.cats.map(c=>[c.name,L.filter(x=>x.cat==c.id).length]))}</div><div class="card"><h3>Per satker</h3>${bars(db.satkers.map(s=>[s.name,L.filter(x=>x.sat==s.id).length]))}</div><div class="card"><h3>Kinerja teknisi (selesai)</h3>${bars(T.map(t=>[t.name,L.filter(c=>c.tech==t.id&&(c.st==5||c.st==6)).length]))}</div></div>`}
function csv(){const rows=[['Tiket','Tanggal','Satker','Pelapor','Kategori','Perangkat','Prioritas','Status','Teknisi'],...db.complaints.map(c=>[c.no,fd(c.t),SK(c.sat),c.rep,CT(c.cat),c.dev,PL[c.pr],SL[c.st],c.tech?U(c.tech).name:''])];const s=rows.map(r=>r.map(v=>{v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'}).join(',')).join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+s],{type:'text/csv'}));a.download='pengaduan.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
// ---------- notif / profile / settings ----------
function notifs(){const N=db.notifs.filter(n=>n.uid==me.id).sort((a,b)=>b.t.localeCompare(a.t));return`<h1>Notifikasi</h1><p><button class="s" onclick="readAll()">Tandai semua dibaca</button></p><div class="card">${N.length?N.map(n=>`<p style="${n.read?'color:var(--g)':'font-weight:600'}"><button class="lk" onclick="rd(${n.id});go('c/${n.cid}')">${esc(n.text)}</button><br><small>${fd(n.t)}</small></p>`).join(''):'<div class="empty">Tidak ada notifikasi.</div>'}</div>`}
function rd(id){sync();const n=db.notifs.find(x=>x.id==id);if(n){n.read=1;save()}}
function readAll(){sync();db.notifs.forEach(n=>{if(n.uid==me.id)n.read=1});save();render()}
function profile(){return`<h1>Profil</h1><form class="card" onsubmit="saveP(event)"><div class="two"><div><label>Nama</label><input name="n" required value="${esc(me.name)}"></div><div><label>Telepon</label><input name="p" value="${esc(me.phone)}" pattern="[0-9+ \\-]{6,}" title="Minimal 6 digit angka"></div><div><label>Email</label><input value="${esc(me.email)}" readonly></div><div><label>Peran</label><input value="${RL[me.role]}${me.satker?' - '+esc(SK(me.satker)):''}" readonly></div><div><label>Kata sandi baru (opsional)</label><input name="w" type="password" minlength="6"></div></div><p><button>Simpan profil</button></p></form>`}
function saveP(e){e.preventDefault();sync();const f=new FormData(e.target),u=db.users.find(x=>x.id==me.id);u.name=f.get('n').trim();u.phone=f.get('p');if(f.get('w'))u.pw=f.get('w');me=u;save();toast('Profil disimpan');render()}
function settings(){return`<h1>Pengaturan</h1><div class="card"><h3>Penyegaran chat otomatis</h3><select onchange="sync();db.ref=+this.value;save();toast('Disimpan')">${[3,5,10].map(s=>`<option value="${s}" ${db.ref==s?'selected':''}>${s} detik</option>`).join('')}</select></div>
${me.role=='A'?`<div class="card"><h3>Kategori pengaduan</h3>${db.cats.map(c=>`<p>${esc(c.name)} <button class="r" onclick="delCat(${c.id})">Hapus</button></p>`).join('')}<form class="row" onsubmit="addCat(event)"><input name="n" placeholder="Kategori baru" required><button>Tambah</button></form></div><div class="card"><h3>Data demo</h3><p>Mengembalikan seluruh data ke kondisi awal.</p><button class="r" onclick="if(confirm('Reset semua data?')){db=seed();save();logout()}">Reset data demo</button></div>`:''}`}
function addCat(e){e.preventDefault();sync();const n=new FormData(e.target).get('n').trim();if(!n)return;if(db.cats.some(c=>c.name.toLowerCase()==n.toLowerCase()))return toast('Kategori sudah ada');db.cats.push({id:nid(db.cats),name:n});save();toast('Kategori ditambahkan');render()}
function delCat(id){sync();if(db.complaints.some(c=>c.cat==id))return toast('Kategori masih dipakai pengaduan');db.cats=db.cats.filter(c=>c.id!=id);save();render()}
// ---------- router ----------
const PG={dash,new:newC,history:list,complaints:list,track,chat,ai:aiView,techs,satkers,reports,analysis,notifs,profile,settings,c:detail};
function render(){db=load()||db;if(me){const f=db.users.find(x=>x.id==me.id);if(f)me=f;else{me=null;sessionStorage.removeItem('sipanda_u')}}
const app=q('#app'),nu=(me?me.id:0)!==lastUser;lastUser=me?me.id:0;
if(!me){const nr=lastKey!=='login';lastKey='login';app.innerHTML=loginView();app.className=(nu?'u-in ':'')+(nr?'r-in':'');return}
let[r='dash',a]=route.split('/');if(r!='c'&&!MENU[me.role].some(m=>m[0]==r))r='dash';const key=me.id+'|'+r+'/'+(a||''),nr=key!==lastKey;lastKey=key;const un=db.notifs.filter(n=>n.uid==me.id&&!n.read).length;
let html;try{html=PG[r](a)}catch(err){console.error(err);html='<div class="card empty">Terjadi kesalahan saat memuat halaman.</div>'}
app.innerHTML=`<div class="top"><button class="s" aria-label="Menu" onclick="q('#side').classList.toggle('open')">Menu</button><b>SIPANDA</b></div><nav class="side" id="side"><h2>SIPANDA</h2><small>${esc(me.name)} - ${RL[me.role]}</small>${MENU[me.role].map(m=>`<button type="button" class="nav ${m[0]==r||(r=='c'&&(m[0]=='history'||m[0]=='complaints'))?'on':''}" data-r="${m[0]}" onclick="go('${m[0]}')">${m[1]}${m[0]=='notifs'&&un?cnt(un):''}</button>`).join('')}<button type="button" class="nav" onclick="logout()">Keluar</button></nav><div class="scrim" onclick="q('#side').classList.remove('open')"></div><main class="main">${html}</main>`;
app.className=(nu?'u-in ':'')+(nr?'r-in':'');
const m=q('#msgs');if(m)m.scrollTop=1e9;if(nr)document.querySelectorAll('.stat b').forEach(countUp)}
addEventListener('hashchange',()=>{route=(location.hash||'').slice(2)||'dash';render()});render();
(function tick(){setTimeout(tick,(db.ref||3)*1000);if(!me)return;const n=load();if(!n)return;db=n;navCount();const el=q('#msgs');if(!el)return;const c=el.dataset.c,k=db.chat.filter(m=>m.cid==c).length;if(+el.dataset.n!=k){el.dataset.n=k;el.innerHTML=msgsHtml(c);el.scrollTop=1e9}})();
