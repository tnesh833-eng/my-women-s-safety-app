'use strict';
const $=id=>document.getElementById(id);
const setStatus=(id,msg)=>{$(id).textContent=msg};
const STORAGE='empowerher.contacts.v2';
let contacts=[], locationLink='', locationTime='', locationVersion=0, deadline=null, journeyExpired=false;
let audio=null, oscillator=null, gain=null, alarmBusy=false;
function connection(){setStatus('network-status',navigator.onLine?'Online • device tools ready':'Offline • some links unavailable')}
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
async function stopAlarm(){
 if(oscillator){try{oscillator.stop()}catch{}oscillator.disconnect();oscillator=null}
 if(gain){gain.disconnect();gain=null}
 if(audio){try{await audio.close()}catch{}audio=null}
 $('alarm').setAttribute('aria-pressed','false');$('alarm').textContent='Start alarm';setStatus('alarm-status','Alarm off.')
}
$('alarm').addEventListener('click',async()=>{
 if(alarmBusy)return;
 alarmBusy=true;$('alarm').disabled=true;
 try{
  if(oscillator){await stopAlarm();return}
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('unsupported');
  audio=new Audio();await audio.resume();if(audio.state!=='running')throw Error('not running');
  oscillator=audio.createOscillator();gain=audio.createGain();oscillator.type='triangle';oscillator.frequency.value=750;gain.gain.value=.16;oscillator.connect(gain);gain.connect(audio.destination);oscillator.start();
  $('alarm').setAttribute('aria-pressed','true');$('alarm').textContent='Stop alarm';setStatus('alarm-status','Sound playing locally. Check device volume.');
 }catch{await stopAlarm();setStatus('alarm-status','Sound unavailable on this device.')}
 finally{alarmBusy=false;$('alarm').disabled=false}
});
window.addEventListener('pagehide',()=>{void stopAlarm()});
$('locate').addEventListener('click',()=>{
 const version=++locationVersion;locationLink='';locationTime='';$('location-actions').hidden=true;renderContacts();
 if(!navigator.geolocation||!window.isSecureContext){setStatus('location-status','Location requires a supported browser and HTTPS or localhost.');return}
 $('locate').disabled=true;setStatus('location-status','Waiting for your location permission and GPS…');
 navigator.geolocation.getCurrentPosition(pos=>{
  if(version!==locationVersion)return;
  const lat=pos.coords.latitude,lon=pos.coords.longitude;
  locationTime=new Date(pos.timestamp).toLocaleString();
  locationLink='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat.toFixed(5)+','+lon.toFixed(5));
  $('map-link').href=locationLink;$('location-actions').hidden=false;$('locate').disabled=false;
  setStatus('location-status','Location captured at '+locationTime+' (approx. ±'+Math.round(pos.coords.accuracy)+' m). Not shared yet.');renderContacts();
 },err=>{if(version!==locationVersion)return;$('locate').disabled=false;setStatus('location-status',err.code===1?'Location permission denied.':err.code===3?'Location timed out. Try again when safe.':'Location unavailable. Check your device settings.')},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
});
$('clear-location').addEventListener('click',()=>{locationVersion++;locationLink='';locationTime='';$('map-link').removeAttribute('href');$('locate').disabled=false;$('location-actions').hidden=true;setStatus('location-status','Location cleared. Previously shared links cannot be recalled.');renderContacts()});
$('copy-location').addEventListener('click',async()=>{try{if(!locationLink)throw Error();await navigator.clipboard.writeText(locationLink);setStatus('location-status','Map link copied. Paste it only to someone you trust.')}catch{setStatus('location-status','Copy unavailable. Open the map link to share manually.')}});
$('share-location').addEventListener('click',async()=>{if(!locationLink)return;if(!navigator.share){$('copy-location').click();return}try{await navigator.share({title:'My location',text:'Location captured '+locationTime,url:locationLink});setStatus('location-status','Share dialog completed. Delivery is not verified.')}catch(err){setStatus('location-status',err.name==='AbortError'?'Sharing cancelled.':'Sharing unavailable. Try copying the link.')}});
function isPhone(v){return /^\+?[0-9]{7,15}$/.test(v)}
function normalizePhone(v){return v.replace(/[\s()-]/g,'')}
function saveContacts(){
 try{if($('remember').checked)localStorage.setItem(STORAGE,JSON.stringify(contacts));else localStorage.removeItem(STORAGE);return true}
 catch{$('remember').checked=false;setStatus('contact-status','Device storage could not be updated. Contacts may not persist.');return false}
}
function smsHref(phone){const message='I need help. Please contact me as soon as you can.'+(locationLink?' My location (captured '+locationTime+'): '+locationLink:'');const sep=/iPhone|iPad|iPod/.test(navigator.userAgent)?'&':'?';return 'sms:'+phone+sep+'body='+encodeURIComponent(message)}
function renderContacts(){
 const list=$('contact-list');list.replaceChildren();
 if(!contacts.length){const li=document.createElement('li');li.textContent='No contacts added.';list.append(li);return}
 contacts.forEach((c,i)=>{
  const li=document.createElement('li'),info=document.createElement('div');info.className='contact-info';const name=document.createElement('strong'),phone=document.createElement('small');name.textContent=c.name;phone.textContent=c.phone;info.append(name,phone);
  const call=document.createElement('a');call.href='tel:'+c.phone;call.className='secondary';call.textContent='Call';call.setAttribute('aria-label','Call '+c.name);
  const sms=document.createElement('a');sms.href=smsHref(c.phone);sms.className='secondary';sms.textContent='SOS draft';sms.setAttribute('aria-label','Open SOS message draft for '+c.name);
  const remove=document.createElement('button');remove.type='button';remove.className='text-button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+c.name);remove.addEventListener('click',()=>{contacts.splice(i,1);if(saveContacts())setStatus('contact-status','Contact removed.');renderContacts()});
  li.append(info,call,sms,remove);list.append(li)
 });
}
try{const raw=localStorage.getItem(STORAGE);if(raw){const data=JSON.parse(raw);if(Array.isArray(data)){contacts=data.filter(c=>c&&typeof c.name==='string'&&typeof c.phone==='string'&&isPhone(c.phone)).slice(0,20);$('remember').checked=true}}}catch{setStatus('contact-status','Saved contacts could not be loaded.')}
renderContacts();
$('remember').addEventListener('change',()=>{if(saveContacts())setStatus('contact-status',$('remember').checked?'Contacts saved on this device.':'Contacts will not persist after closing or reloading this page.')});
$('contact-form').addEventListener('submit',e=>{e.preventDefault();const name=$('contact-name').value.trim(),phone=normalizePhone($('contact-phone').value);
 if(!name||!isPhone(phone)){setStatus('contact-status','Enter a name and a valid phone number (7–15 digits, optional +).');return}
 if(contacts.length>=20){setStatus('contact-status','Maximum 20 contacts.');return}
 if(contacts.some(c=>c.phone===phone)){setStatus('contact-status','This number is already saved.');return}
 contacts.push({name,phone});if(saveContacts())setStatus('contact-status','Contact added.');e.target.reset();renderContacts()
});
$('clear-contacts').addEventListener('click',()=>{if(contacts.length&&!confirm('Clear all contacts from this page and device?'))return;contacts=[];$('remember').checked=false;if(saveContacts())setStatus('contact-status','Contacts cleared.');renderContacts()});
function updateTimer(){
 if(deadline===null)return;
 const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
 $('timer').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 if(seconds===0&&!journeyExpired){journeyExpired=true;setStatus('journey-status','Check-in due. Contact a trusted person if needed. No alert was sent.')}
}
function finishJourney(message){deadline=null;journeyExpired=false;$('timer').textContent='—:—';$('check-in').disabled=true;$('cancel-journey').disabled=true;setStatus('journey-status',message)}
$('journey-form').addEventListener('submit',e=>{e.preventDefault();deadline=Date.now()+Number($('journey-minutes').value)*60000;journeyExpired=false;$('check-in').disabled=false;$('cancel-journey').disabled=false;setStatus('journey-status','Reminder active only while this page stays open.');updateTimer()});
$('check-in').addEventListener('click',()=>finishJourney('Checked in locally. No message was sent.'));
$('cancel-journey').addEventListener('click',()=>finishJourney('Reminder cancelled.'));
setInterval(updateTimer,500);document.addEventListener('visibilitychange',updateTimer);
if('serviceWorker'in navigator&&window.isSecureContext){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>setStatus('offline-status','Offline app shell installed. External maps, messages and calls still depend on your device and connectivity.')).catch(()=>setStatus('offline-status','Offline installation unavailable.'))}


// AI Safety Assistant (Gemini via server-side /api/gemini)
function appendChatMessage(type, label, text){
  const chat=$('assistantChat'); if(!chat) return;
  const wrap=document.createElement('div'); wrap.className='chat-message chat-message-'+type;
  const labelEl=document.createElement('div'); labelEl.className='chat-label'; labelEl.textContent=label;
  const bubble=document.createElement('div'); bubble.className='chat-bubble'; bubble.textContent=text;
  wrap.append(labelEl,bubble); chat.appendChild(wrap); chat.scrollTop=chat.scrollHeight;
}
async function handleAssistantSubmit(event){
  event.preventDefault();
  const input=$('assistantInput'); const status=$('assistantStatus'); const sendBtn=$('assistantSendBtn');
  const message=(input.value||'').trim();
  if(!message){ status.className='status-line assistant-status is-error'; status.textContent='Please enter a message before sending.'; return; }
  appendChatMessage('user','You',message);
  input.value=''; input.focus();
  sendBtn.disabled=true; sendBtn.textContent='Sending...';
  status.className='status-line assistant-status is-loading'; status.textContent='Getting a response from the safety assistant...';
  try{
    const response=await fetch('/api/gemini',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
    let data=null; try{ data=await response.json(); }catch{ data=null; }
    if(!response.ok){
      const errMsg=(data && (data.error||data.message)) ? (data.error||data.message) : ('The assistant could not respond (HTTP '+response.status+'). Please try again.');
      appendChatMessage('error','Assistant error',errMsg);
      status.className='status-line assistant-status is-error'; status.textContent=errMsg; return;
    }
    const reply=data && typeof data.reply==='string' ? data.reply.trim() : '';
    if(!reply){
      const emptyMsg='The assistant returned an empty response. Please try again.';
      appendChatMessage('error','Assistant error',emptyMsg);
      status.className='status-line assistant-status is-error'; status.textContent=emptyMsg; return;
    }
    appendChatMessage('assistant','EmpowerHer Assistant',reply);
    status.className='status-line assistant-status is-ready'; status.textContent='Response received.';
  }catch(err){
    const netMsg='Could not reach the AI assistant. The server endpoint (/api/gemini) must be available (for example on Vercel). Please try again.';
    appendChatMessage('error','Assistant error',netMsg);
    status.className='status-line assistant-status is-error'; status.textContent=netMsg;
  }finally{
    sendBtn.disabled=false; sendBtn.textContent='Send';
  }
}
const assistantForm=$('assistantForm');
if(assistantForm) assistantForm.addEventListener('submit',handleAssistantSubmit);
