"use strict";
// Đồng bộ: sửa trên máy trước, gửi lên sau. Mất mạng vẫn dùng được.
const MK="quan-ly-no-sync",M=Object.assign({pass:"",rev:0,at:null,dirty:false},(()=>{try{return JSON.parse(localStorage.getItem(MK))}catch(e){}})());
let seq=0,busy=false,again=false,timer=0,state="Đang kết nối";
const keep=()=>{try{localStorage.setItem(MK,JSON.stringify(M))}catch(e){}};
const hasData=()=>S.loans.length||S.borrows.length||S.log.length;
function status(t){state=t;$("#stat").textContent=syncText()}
function syncText(){return memOnly?"Trình duyệt không cho lưu, hãy dùng Sao lưu":state+(M.dirty?" · Có thay đổi chưa gửi":"")}
function markDirty(){seq++;M.dirty=true;keep();clearTimeout(timer);timer=setTimeout(sync,600)}
const idle=()=>!$("#dlg").open&&!/^(INPUT|SELECT)$/.test(document.activeElement?.tagName||"");
function adopt(r){S=r.state;undo=[];M.rev=r.rev;M.at=r.at;M.dirty=false;keep();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){memOnly=true}render()}
async function call(method,body){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),15e3);
  try{const r=await fetch("/api/state",{method,cache:"no-store",signal:c.signal,headers:{Authorization:"Bearer "+encodeURIComponent(M.pass),...(body?{"Content-Type":"application/json"}:{})},body:body&&JSON.stringify(body)});
    return{code:r.status,...await r.json()}}finally{clearTimeout(t)}}
async function sync(){
  if(!M.pass){status("Chưa đăng nhập đồng bộ");return}
  if(busy){again=true;return}busy=true;again=false;
  try{
    const s0=seq,r=M.dirty?await call("PUT",{rev:M.rev,state:S}):await call("GET");
    if(r.code===401){M.pass="";keep();status("Sai mật khẩu");login("Mật khẩu không đúng.")}
    else if(r.code===409&&!r.state){M.rev=0;keep();again=true}
    else if(r.code===409&&JSON.stringify(r.state)===JSON.stringify(S)){M.rev=r.rev;M.at=r.at;M.dirty=false;keep();status("Đã đồng bộ")}
    else if(r.code===409){status("Dữ liệu hai máy khác nhau");conflict(r)}
    else if(r.code!==200)status(r.error||"Lỗi máy chủ "+r.code);
    else{
      if("state" in r){
        if(!r.state){if(hasData()){M.rev=0;M.dirty=true;keep();again=true}}
        else if(seq!==s0)again=true;
        else if(r.rev!==M.rev){if(!idle()){status("Có dữ liệu mới, đang chờ bạn nhập xong");return}
          if(M.rev===0&&hasData()){conflict(r);return}
          if(!valid(r.state)){status("Dữ liệu trên máy chủ bị lỗi");return}adopt(r)}
      }else{M.rev=r.rev;M.at=r.at;if(seq===s0)M.dirty=false;else again=true;keep()}
      status("Đã đồng bộ "+new Date().toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}));
    }
  }catch(e){status("Mất kết nối, dữ liệu đang lưu trên máy này")}
  finally{busy=false;if(again){again=false;clearTimeout(timer);timer=setTimeout(sync,300)}}
}
function login(err){const D=$("#dlg");if(D.open)return;
  D.innerHTML=`<form><h2>Đăng nhập đồng bộ</h2><p class="mut">Nhập mật khẩu bạn đã đặt ở biến APP_PASSWORD trên Vercel. Máy này sẽ ghi nhớ.</p><label class="f">Mật khẩu<input type="password" name="p" required autocomplete="current-password"></label><p class="bad" role="alert">${err||""}</p><div class="row" style="justify-content:end"><button type="button" data-a="cancel">Để sau</button><button class="p">Đăng nhập</button></div></form>`;
  D.querySelector("form").onsubmit=e=>{e.preventDefault();M.pass=e.target.elements.p.value;keep();D.close();status("Đang kết nối");sync()};D.showModal()}
function conflict(r){const D=$("#dlg");if(D.open)return;
  const sum=s=>`${s.loans.filter(open).length} khoản · dư nợ ${vnd(s.loans.reduce((a,l)=>a+l.bal,0))} · tiền mặt ${vnd(s.cash)}<br>Ghi gần nhất: ${s.log[0]?dm(s.log[0].d)+" – "+esc(s.log[0].msg):"chưa có"}`;
  D.innerHTML=`<h2>Dữ liệu hai máy khác nhau</h2><p>Cả máy này và máy chủ đều có thay đổi. Chọn bản muốn giữ. Bản còn lại sẽ bị thay thế trên mọi máy, nên hãy Sao lưu trước nếu chưa chắc.</p><div class="note"><b>Máy này</b><br>${sum(S)}</div><div class="note warn"><b>Máy chủ</b> (${new Date(r.at).toLocaleString("vi-VN")})<br>${sum(r.state)}</div><div class="row"><button type="button" data-a="export">Sao lưu máy này</button><button type="button" class="p" id="mine">Giữ bản máy này</button><button type="button" class="p" id="theirs">Lấy bản máy chủ</button></div>`;
  $("#mine").onclick=()=>{M.rev=r.rev;M.dirty=true;keep();D.close();sync()};
  $("#theirs").onclick=()=>{D.close();adopt(r);status("Đã lấy bản máy chủ")};D.showModal()}
A.sync=()=>M.pass?sync():login();
if(M.pass)sync();else{status("Chưa đăng nhập đồng bộ");login()}
addEventListener("online",sync);document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
setInterval(()=>{if(!document.hidden&&M.pass)sync()},30e3);
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
