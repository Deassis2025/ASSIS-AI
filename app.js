const $=s=>document.querySelector(s);
const welcome=$('#welcome'),messages=$('#messages'),promptBox=$('#prompt'),historyBox=$('#history'),toastBox=$('#toast');
let chats=[],current=[],busy=false,pendingImage=null,recognition=null;
function toast(t){toastBox.textContent=t;toastBox.classList.add('show');setTimeout(()=>toastBox.classList.remove('show'),3000)}
function addMessage(role,text){
 const el=document.createElement('div');el.className='message '+role;
 const av=document.createElement('div');av.className='message-avatar';av.textContent=role==='user'?'Você':'A';
 const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;
 if(role==='assistant'){const speak=document.createElement('button');speak.className='speak-btn';speak.type='button';speak.title='Ouvir resposta';speak.textContent='🔊';speak.onclick=()=>speakText(text);bubble.append(document.createElement('br'),speak)}
 el.append(av,bubble);messages.append(el);$('#conversation').scrollTop=$('#conversation').scrollHeight;return bubble;
}
function speakText(text){if(!('speechSynthesis'in window)){toast('Leitura de voz não disponível neste navegador.');return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='pt-BR';speechSynthesis.speak(u)}
function cleanMessages(list){return list.map(m=>({role:m.role,text:m.text||''}))}
function renderHistory(){historyBox.innerHTML='';chats.slice().reverse().forEach((c,i)=>{const el=document.createElement('div');el.className='history-item';el.textContent=c.title;el.onclick=()=>loadChat(chats.length-1-i);historyBox.append(el)});if(!chats.length)historyBox.innerHTML='<p class="empty-history">Suas conversas aparecerão aqui.</p>'}
function saveChat(){
 if(!current.length)return;
 const stored=cleanMessages(current),title=current.find(x=>x.role==='user')?.text.slice(0,36)||'Conversa com imagem';
 const existing=chats.find(c=>c.id===sessionId);
 if(existing){existing.messages=stored;existing.title=title}else chats.push({id:sessionId,title,messages:stored});
 chats=chats.slice(-40);try{localStorage.setItem('assis_chats',JSON.stringify(chats))}catch{toast('Armazenamento cheio: apague conversas antigas.')}
 renderHistory();
}
let sessionId=crypto.randomUUID();
try{chats=JSON.parse(localStorage.getItem('assis_chats')||'[]')}catch{chats=[]}
renderHistory();
function loadChat(i){const c=chats[i];if(!c)return;sessionId=c.id;current=c.messages||[];messages.innerHTML='';welcome.hidden=true;current.forEach(m=>addMessage(m.role,m.text));$('#sidebar').classList.remove('open')}
function newChat(){current=[];sessionId=crypto.randomUUID();messages.innerHTML='';welcome.hidden=false;clearAttachment();$('#sidebar').classList.remove('open');promptBox.focus()}
function clearAttachment(){pendingImage=null;$('#imageInput').value='';$('#attachmentPreview').hidden=true;$('#attachmentPreview').textContent=''}
async function send(text){
 text=text.trim();if((!text&&!pendingImage)||busy)return;
 busy=true;welcome.hidden=true;
 const userMessage={role:'user',text:text||'Analise a imagem anexada.'};
 if(pendingImage)userMessage.image=pendingImage;
 current.push(userMessage);addMessage('user',userMessage.text+(userMessage.image?'  🖼️ Imagem anexada':''));clearAttachment();
 promptBox.value='';promptBox.style.height='auto';const bubble=addMessage('assistant','Estou preparando sua resposta...');$('#sendBtn').disabled=true;
 try{
  const endpoint=window.ASSIS_API_URL;if(!endpoint)throw new Error('API não configurada.');
  const memory=localStorage.getItem('assis_memory')||'';
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:current.slice(-16),memory})});
  const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(`Servidor HTTP ${res.status}: ${data.error||'falha no servidor'}`);
  if(!data.reply)throw new Error(data.error||'O servidor não retornou resposta.');
  bubble.textContent=data.reply;
  const speak=document.createElement('button');speak.className='speak-btn';speak.type='button';speak.title='Ouvir resposta';speak.textContent='🔊';speak.onclick=()=>speakText(data.reply);bubble.append(document.createElement('br'),speak);
  current.push({role:'assistant',text:data.reply});saveChat();
 }catch(e){bubble.textContent='Não consegui conectar ao ASSIS AI: '+(e.message||'erro desconhecido')+'.';current.pop();current.push({role:'assistant',text:bubble.textContent});saveChat()}
 finally{busy=false;$('#sendBtn').disabled=false;promptBox.focus()}
}
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();send(promptBox.value)});
promptBox.addEventListener('input',()=>{promptBox.style.height='auto';promptBox.style.height=Math.min(promptBox.scrollHeight,140)+'px'});
document.querySelectorAll('.suggestion').forEach(b=>b.addEventListener('click',()=>send(b.textContent.replace(/^\S+\s/,''))));
$('#newChat').onclick=newChat;$('#clearBtn').onclick=newChat;$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
$('#settingsBtn').onclick=()=>{const d=$('#settingsDialog');$('#memoryInput').value=localStorage.getItem('assis_memory')||'';d.showModal()};
$('#settingsForm').addEventListener('submit',e=>{if(e.submitter?.id==='saveMemoryBtn'){localStorage.setItem('assis_memory',$('#memoryInput').value.trim());toast('Memória salva neste aparelho.')}});
$('#clearMemoryBtn').onclick=()=>{$('#memoryInput').value='';localStorage.removeItem('assis_memory');toast('Memória apagada.')};
$('#attachBtn').onclick=()=>$('#imageInput').click();
$('#imageInput').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){toast('Escolha um arquivo de imagem.');return}if(file.size>4*1024*1024){toast('A imagem deve ter até 4 MB.');e.target.value='';return}const dataUrl=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});pendingImage={mimeType:file.type,data:dataUrl.split(',')[1]};const p=$('#attachmentPreview');p.textContent='🖼️ '+file.name+' — pronto para enviar';p.hidden=false;});
$('#micBtn').onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Ditado por voz não é suportado neste navegador.');return}if(recognition){recognition.stop();recognition=null;$('#micBtn').classList.remove('active');return}recognition=new SR();recognition.lang='pt-BR';recognition.interimResults=false;recognition.onresult=e=>{promptBox.value+=(promptBox.value?' ':'')+e.results[0][0].transcript;promptBox.dispatchEvent(new Event('input'))};recognition.onerror=()=>toast('Não foi possível captar a voz. Verifique a permissão do microfone.');recognition.onend=()=>{$('#micBtn').classList.remove('active');recognition=null};$('#micBtn').classList.add('active');recognition.start()};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
