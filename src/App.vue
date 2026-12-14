<script setup>
import {computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {invoke,isTauri} from '@tauri-apps/api/core'
import {getCurrentWebviewWindow} from '@tauri-apps/api/webviewWindow'
import {ArrowLeft,BatteryLow,BatteryMedium,Bluetooth,ChevronDown,ChevronRight,Clock3,History as HistoryIcon,Monitor,Move,Plus,RefreshCw,Settings2,X,Zap} from 'lucide-vue-next'
import Indicator from './Indicator.vue'
import DeviceIcon from './DeviceIcon.vue'
import DeviceIconPicker from './DeviceIconPicker.vue'
import Segmented from './Segmented.vue'
import History from './History.vue'
import SettingRow from './SettingRow.vue'
import SwitchControl from './SwitchControl.vue'
import SetupCalibration from './SetupCalibration.vue'
import WindowBar from './WindowBar.vue'
import {appName,clone,defaults,labels,levelText,samples,selected,sources,tone} from './model.js'

const native=isTauri()
const nav=[['devices','Dispositivos',BatteryMedium],['discover','Añadir dispositivo',Plus],['settings','Ajustes',Settings2]]
const page=ref('devices')
const settings=ref(defaults())
const snapshot=ref({devices:[],known_devices:[],inventory:[],overlay_devices:[],overlay_readable:[],rows:[],screens:[],demo:0,notices:[],searching:false,search_completed:0})
const ready=ref(!native),error=ref(''),notice=ref(''),searchPending=ref(false)
const placementKey=ref('group'),historyRevision=ref(0),shortcutDraft=ref(settings.value.shortcut)
const cardHistory=ref(null), clock=ref(Date.now()/1000), setup=ref(null), diagnostic=ref(false)
const historyDevice=ref(''),historyDays=ref(30),loadingCardHistory=ref(false)
const batteryToast=ref(null)
let revision=0,editVersion=0,savedVersion=0,hydrating=false,timer,unlisten,syncSequence=0,saveRequest,minuteTimer,clockTimer,toastTimer
let cardHistoryRequest=0
const profile=computed(()=>settings.value.profiles.find(p=>p.id===settings.value.active) ?? settings.value.profiles[0])
const receiverOnly=device=>device.source==='logitech_g733' && device.level==='unknown'
const tracked=id=>settings.value.tracked===null || settings.value.tracked.includes(id)
const shownDevices=computed(()=>{
  const score=d=>d.level?.percent ?? [5,35,65,100][d.level?.tier] ?? 101
  const rank=new Map(settings.value.device_order.map((id,index)=>[id,index]))
  const devices=new Map((snapshot.value.known_devices??[]).map(d=>[d.id,{...d,level:'unknown',offline:true}]))
  for(const device of snapshot.value.devices){
    devices.set(device.id,receiverOnly(device)?{...device,offline:true}:device)
  }
  return [...devices.values()].filter(d=>tracked(d.id) && !settings.value.devices[d.id]?.hidden).sort((a,b)=>settings.value.manual_order
    ? (rank.get(a.id)??256)-(rank.get(b.id)??256) : Number(!!a.offline)-Number(!!b.offline) || score(a)-score(b))
})
const deviceGroups=computed(()=>[
  {id:'active',title:'Activos',devices:shownDevices.value.filter(device=>!device.offline)},
  {id:'offline',title:'Desconectados',devices:shownDevices.value.filter(device=>device.offline)},
].filter(group=>group.devices.length))
const disconnectedCount=computed(()=>shownDevices.value.filter(device=>device.offline).length)
const selectableDevices=computed(()=>{
  const ids=new Set(snapshot.value.overlay_devices)
  return snapshot.value.devices.filter(d=>ids.has(d.id) && !prefs(d.id).hidden)
})
const foundDevices=computed(()=>{
  const live=snapshot.value.devices
  const names=new Set(live.map(d=>d.name.toLowerCase()))
  return [
    ...live.filter(d=>!tracked(d.id)||prefs(d.id).hidden).map(d=>({...d,supported:true})),
    ...snapshot.value.inventory.filter(d=>!names.has(d.name.toLowerCase())&&!tracked(d.id)),
  ]
})
const previewRows=computed(()=>snapshot.value.demo?samples(2):snapshot.value.rows)
const previewOpacity=computed(()=>profile.value.smart && previewRows.value.some(d=>d.low)?100:profile.value.opacity)
const searching=computed(()=>searchPending.value || snapshot.value.searching)
const defaultPlace={monitor:'',x:{far:16},y:{near:16}}
const position=computed(()=>profile.value.positions[placementKey.value] ?? profile.value.positions.group ?? defaultPlace)
const corners=[['near','near','Superior izquierda'],['far','near','Superior derecha'],['near','far','Inferior izquierda'],['far','far','Inferior derecha']]
const sizeOptions=[80,100,125,150].map(n=>[n,n+' %'])

function report(e){error.value=String(e?.message || e)}
function closeBatteryToast(){clearTimeout(toastTimer);batteryToast.value=null}
function showBatteryToast(alert){
  clearTimeout(toastTimer)
  batteryToast.value=alert
  toastTimer=setTimeout(closeBatteryToast,8000)
}
function assign(newSettings){
  hydrating=true
  settings.value=newSettings
  shortcutDraft.value=newSettings.shortcut
  hydrating=false
}
async function sync(){
  if(!native) return
  const sequence=++syncSequence
  const result=await invoke('snapshot')
  if(sequence!==syncSequence) return
  if(result.search_completed>snapshot.value.search_completed){
    historyRevision.value++
    void refreshCards()
  }
  snapshot.value=result
  if(!saveRequest && editVersion===savedVersion && result.revision>=revision){
    revision=result.revision
    if(JSON.stringify(result.settings)!==JSON.stringify(settings.value)) assign(result.settings)
  }
}
function save(){
  if(!native) return Promise.resolve(true)
  clearTimeout(timer)
  if(saveRequest) return saveRequest
  if(editVersion===savedVersion) return Promise.resolve(true)
  saveRequest=(async()=>{
    let succeeded=true
    while(editVersion!==savedVersion){
      const version=editVersion
      try {
        revision=await invoke('preferences',{settings:clone(settings.value),revision})
        error.value=''
      }catch(e){
        report(e)
        succeeded=false
      }
      savedVersion=version
      if(!succeeded){
        savedVersion=editVersion
        break
      }
    }
    return succeeded
  })().finally(async()=>{
    saveRequest=null
    await sync().catch(report)
  })
  return saveRequest
}
watch(settings,()=>{
  if(!ready.value || hydrating) return
  if(!native){localStorage.setItem('volt.browserPreview.v2',JSON.stringify(settings.value));return}
  editVersion++
  clearTimeout(timer)
  timer=setTimeout(save,180)
},{deep:true,flush:'sync'})
watch(page,(next)=>{
  notice.value='';error.value='';setup.value=null
  document.querySelector('.workspace')?.scrollTo(0,0)
  if(next==='discover' && ready.value) void search(true)
  if(next==='devices') void refreshCards()
})
watch(()=>snapshot.value.low_battery_alert?.id,()=>{
  const alert=snapshot.value.low_battery_alert
  if(alert) showBatteryToast(alert)
})
onMounted(async()=>{
  try {
    if(native){
      const legacy=localStorage.getItem('volt.options')
      if(legacy){
        try {await invoke('migrate',{legacy:JSON.parse(legacy)});localStorage.removeItem('volt.options')}
        catch(e){report(e)}
      }
      unlisten=await getCurrentWebviewWindow().listen('volt-change',()=>sync().catch(report))
      await sync()
      void refreshCards()
      minuteTimer=setInterval(refreshCards,60000)
    } else {
      const stored=localStorage.getItem('volt.browserPreview.v2')
      if(stored) {
        const previous=JSON.parse(stored)
        if(previous.version===3){
          if(previous.poll_secs===5) previous.poll_secs=30
          if(previous.poll_devices_secs===25) previous.poll_devices_secs=30
        }
        assign({...defaults(),...previous,version:4})
      }
    }
  }catch(e){report(e)}
  finally{ready.value=true;clockTimer=setInterval(()=>clock.value=Date.now()/1000,1000)}
})
onUnmounted(()=>{clearTimeout(timer);clearInterval(minuteTimer);clearInterval(clockTimer);clearTimeout(toastTimer);unlisten?.()})

async function action(kind,value=null){
  try {
    if(native){
      if(!await save()) return
      await invoke('action',{kind,value})
      if(kind!=='quit') await sync()
    } else if(kind==='demo') snapshot.value.demo=Number(value)
    else if(kind==='edit' || kind==='stop_edit') snapshot.value.editing=kind==='edit'
    else if(kind==='preview_low_battery') showBatteryToast({name:'Dispositivo de prueba',level:{percent:Math.min(profile.value.threshold,10)},preview:true})
    return true
  }catch(e){report(e)}
}
async function search(discover=false){
  if(searching.value) return
  searchPending.value=true
  error.value=''
  try {await action(discover?'discover':'refresh')}
  finally {searchPending.value=false}
}
function prefs(id){
  return settings.value.devices[id] ?? {alias:'',icon:'',threshold:null,hidden:false}
}
function name(device){return prefs(device.id).alias||device.name}
function deviceOption(id,key,value){settings.value.devices[id]={...prefs(id),[key]:value}}
async function refreshCards(){
  if(!native || page.value!=='devices' || !settings.value.history) return
  const request=++cardHistoryRequest
  loadingCardHistory.value=true
  try {
    const histories=await invoke('card_history')
    if(request===cardHistoryRequest) cardHistory.value=histories
  } catch {
    if(request===cardHistoryRequest) cardHistory.value=null
  } finally {
    if(request===cardHistoryRequest) loadingCardHistory.value=false
  }
}
function updated(device){
  const seconds=Math.max(0,Math.floor(clock.value-device.at))
  if(seconds<5) return 'Actualizado ahora'
  if(seconds<60) return 'Actualizado hace '+seconds+' s'
  if(seconds<3600) return 'Actualizado hace '+Math.floor(seconds/60)+' min'
  if(seconds<86400) return 'Actualizado hace '+Math.floor(seconds/3600)+' h'
  return 'Actualizado hace '+Math.floor(seconds/86400)+' d'
}
function duration(minutes){
  if(minutes<=0) return '<1 min'
  const days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24
  if(days) return hours?days+' d '+hours+' h':days+' d'
  if(hours) return minutes%60?hours+' h '+minutes%60+' min':hours+' h'
  return minutes+' min'
}
function runtime(device){
  if(device.charging || device.level==='wired' || device.source==='manual') return null
  return settings.value.history?cardHistory.value?.charts?.[device.id]?.runtime:null
}
function runtimeLabel(device){
  const estimate=runtime(device)
  if(device.level?.percent<=10 || device.level?.tier===0) return 'Batería en reserva'
  if(!estimate) return settings.value.history?'Calculando autonomía':'Historial desactivado'
  const low=duration(estimate.low_minutes), high=duration(estimate.high_minutes)
  return '≈ '+(low===high?low:low+' – '+high)
}
function historyUnavailable(id){
  if(!settings.value.history) return 'El registro de lecturas está desactivado.'
  if(!cardHistory.value?.last_readings) return loadingCardHistory.value?'Consultando lecturas guardadas…':'El historial local no está disponible.'
  return Object.hasOwn(cardHistory.value.last_readings,id)?'':'Todavía no hay lecturas guardadas.'
}
function openHistory(id=''){
  historyDevice.value=id
  const last=cardHistory.value?.last_readings?.[id]
  historyDays.value=last && clock.value-last>30*86400?365:30
  page.value='history'
}
function sparkline(id){
  const values=cardHistory.value?.charts?.[id]?.values
  return values?.length>1?values.map((value,index)=>`${index*200/(values.length-1)},${26-value*.24}`).join(' '):''
}
function beginSetup(device){setup.value=device}
async function addDevice(device,configuration=null){
  if(settings.value.tracked===null){notice.value='Espera a que termine la primera búsqueda.';return}
  settings.value.tracked=selected(settings.value.tracked,device.id,true)
  deviceOption(device.id,'hidden',false)
  if(typeof configuration==='number'){
    settings.value.manual_devices[device.id]={name:device.name,category:device.category,percent:configuration,at:Math.floor(clock.value)}
  } else if(configuration){
    settings.value.calibrated_devices[device.id]={name:device.name,category:device.category,...configuration}
  }
  if(await save()) {
    if(!native && typeof configuration==='number') snapshot.value.devices.push({...settings.value.manual_devices[device.id],id:device.id,source:'manual',level:{percent:configuration}})
    page.value='devices'
    if(configuration && typeof configuration==='object') void search()
  }
}
function changeManual(device,event){
  const saved=settings.value.manual_devices[device.id]
  if(!saved) return
  setNumber(saved,'percent',event,0,100)
  saved.at=Math.floor(clock.value)
}
async function checkDevice(){diagnostic.value=true;await search()}
let draggedDevice=''
function orderDevice(id,target){
  if(!target) return
  const devices=shownDevices.value
  const source=devices.find(device=>device.id===id)
  if(!source || Boolean(source.offline)!==Boolean(target.offline)) return
  const ids=devices.map(device=>device.id)
  const from=ids.indexOf(id)
  const index=ids.indexOf(target.id)
  if(index<0 || from===index) return
  ids.splice(from,1)
  ids.splice(index,0,id)
  settings.value.device_order=[...ids,...settings.value.device_order.filter(id=>!ids.includes(id))].slice(0,256)
}
function setThreshold(device,text){
  const max=device.level?.tier!==undefined?3:100
  deviceOption(device.id,'threshold',text===''?null:Math.min(max,Math.max(0,Math.round(Number(text)||0))))
}
function moveWidget(id,on){
  profile.value.detached=selected(profile.value.detached,id,on)
  if(!on && placementKey.value===id) placementKey.value='group'
}
function chooseCorner(x,y){profile.value.positions[placementKey.value]={monitor:position.value.monitor,x:{[x]:16},y:{[y]:16}}}
function setMonitor(monitor){profile.value.positions[placementKey.value]={...clone(position.value),monitor}}
function resetPosition(){delete profile.value.positions[placementKey.value];notice.value='Posición restablecida.'}
function chargeWidth(device){
  if(typeof device.level?.percent === 'number') return device.level.percent
  if(typeof device.level?.tier === 'number') return (device.level.tier+1)*25
  return 0
}
function setNumber(object,key,event,min,max){
  object[key]=Math.min(max,Math.max(min,Math.round(Number(event.target.value)||min)))
  event.target.value=object[key]
}
</script>

<template>
  <div class="shell" :data-theme="profile.theme.mode" :class="{'reduce-motion':settings.reduce_motion}" :data-view="page">
    <WindowBar @error="report"/>
    <aside class="sidebar">
      <nav aria-label="Secciones">
        <button v-for="[id,title,icon] in nav" :key="id" :aria-current="(page===id || id==='devices' && page==='history')?'page':undefined" @click="page=id">
          <component :is="icon" :size="18"/>{{title}}
        </button>
      </nav>
    </aside>
    <main class="workspace">
      <div class="view-content" :class="{'settings-content':page==='settings','devices-content':page==='devices'}">
      <p v-if="error || snapshot.message" class="feedback error" role="alert">{{error || snapshot.message}}</p>
      <p v-if="notice" class="feedback" role="status">{{notice}}</p>
      <template v-if="page==='devices'">
        <header class="view-heading devices-heading">
          <h1>Dispositivos</h1>
          <button type="button" class="device-action-button reading-refresh" :disabled="!ready || searching" @click="search()"><RefreshCw :size="15" :class="{spinning:searching}"/><span role="status">{{searching?'Actualizando…':'Actualizar lecturas'}}</span></button>
          <p v-if="shownDevices.length" class="devices-count">{{shownDevices.length === 1 ? '1 dispositivo en seguimiento' : shownDevices.length+' dispositivos en seguimiento'}}<template v-if="disconnectedCount"> · {{disconnectedCount}} {{disconnectedCount===1?'desconectado':'desconectados'}}</template></p>
          <dl class="reading-cadence" aria-label="Intervalo de consulta">
            <div><dt>Dispositivos</dt><dd>cada {{settings.poll_devices_secs}} s</dd></div>
            <div><dt><span class="reading-cadence-separator" aria-hidden="true">·</span>Mandos XInput</dt><dd>cada {{settings.poll_secs}} s</dd></div>
          </dl>
        </header>

        <div v-if="!shownDevices.length" class="empty devices-empty">
          <h2>{{searching?'Buscando dispositivos…':'Aún no hay dispositivos'}}</h2>
          <div class="actions" v-if="!searching">
            <button class="button" type="button" @click="page='discover'"><Plus :size="15"/> Añadir dispositivo</button>
          </div>
        </div>
        <section v-for="group in deviceGroups" :key="group.id" class="device-group" :class="{'offline-group':group.id==='offline'}" :aria-labelledby="'devices-'+group.id">
          <h2 :id="'devices-'+group.id" class="device-group-heading"><i aria-hidden="true"></i>{{group.title}}</h2>
          <div class="device-grid" :class="{'dense-grid':settings.compact_cards}">
            <details v-for="(device,index) in group.devices" :key="device.id" class="device-card" :class="{'device-offline':device.offline}" :data-tone="device.offline?undefined:tone(device)" :draggable="settings.manual_order"
              @dragstart="draggedDevice=device.id" @dragend="draggedDevice=''" @dragover.prevent @drop.prevent="orderDevice(draggedDevice,device)">
              <summary class="device-card-summary">
                <span class="card-title">
                  <DeviceIconPicker :device="device" :name="name(device)" :model-value="prefs(device.id).icon" @update:model-value="deviceOption(device.id,'icon',$event)"/>
                  <strong>{{name(device)}}</strong>
                  <span class="device-more" aria-hidden="true"><ChevronDown :size="16"/></span>
                </span>
                <div v-if="!device.offline" class="charge-reading">
                  <span class="charge-value" :class="{'text-level':device.level?.percent===undefined}">
                    <Zap v-if="device.charging" :size="14"/>{{device.level?.percent===undefined?levelText(device.level):device.level.percent+'%'}}
                  </span>
                  <small>{{device.charging?'Cargando':device.source==='manual'?'Lectura manual':updated(device)}}</small>
                </div>
                <div v-if="device.level?.percent!==undefined || device.level?.tier!==undefined" class="charge-track" aria-hidden="true"><span :style="{width:chargeWidth(device)+'%'}"></span></div>
                <div v-if="!device.offline && !device.charging && device.level!=='wired' && device.level!=='unknown' && device.source!=='manual'" class="device-runtime" :class="{'has-runtime':runtime(device)}"
                  :title="runtime(device) && (runtime(device).recent?'Estimación según la descarga reciente':'Estimación según varios ciclos de descarga')">
                  <Clock3 :size="14" aria-hidden="true"/>
                  <div><strong>{{runtimeLabel(device)}}</strong><small v-if="runtime(device)">Hasta {{runtime(device).target==='Crítica'?'nivel crítico':'el '+runtime(device).target}}</small></div>
                </div>
              </summary>
              <div class="device-settings">
                <label class="field">Nombre personalizado<input maxlength="80" :value="prefs(device.id).alias" :placeholder="device.name" @change="deviceOption(device.id,'alias',$event.target.value.trim())"/></label>
                <div class="device-actions" v-if="device.source!=='manual'">
                  <button type="button" class="device-action-button card-history-button" :disabled="Boolean(historyUnavailable(device.id))"
                    :aria-describedby="historyUnavailable(device.id)?'history-unavailable-'+device.id:undefined" @click="openHistory(device.id)">
                    <HistoryIcon :size="15" aria-hidden="true"/> Ver historial
                    <ChevronRight v-if="!historyUnavailable(device.id)" class="card-history-arrow" :size="15" aria-hidden="true"/>
                  </button>
                  <small v-if="historyUnavailable(device.id)" :id="'history-unavailable-'+device.id">{{historyUnavailable(device.id)}}</small>
                </div>
                <svg v-if="settings.history && sparkline(device.id)" class="sparkline" viewBox="0 0 200 28" preserveAspectRatio="none" role="img" aria-label="Tendencia reciente de batería"><polyline :points="sparkline(device.id)"/></svg>
                <label v-if="device.source==='manual'" class="field">Nivel de batería (%)<input type="number" min="0" max="100" :value="device.level.percent" @change="changeManual(device,$event)"/></label>
                <div v-if="settings.manual_order" class="actions">
                  <button class="button" :disabled="index===0" @click="orderDevice(device.id,group.devices[index-1])">Subir</button>
                  <button class="button" :disabled="index===group.devices.length-1" @click="orderDevice(device.id,group.devices[index+1])">Bajar</button>
                </div>
                <label v-if="settings.history && settings.notify_stale" class="field">Aviso de lectura antigua
                  <select :value="prefs(device.id).stale_days ?? ''" @change="deviceOption(device.id,'stale_days',$event.target.value===''?null:Number($event.target.value))">
                    <option value="">General</option><option value="0">Desactivado</option>
                    <option v-for="days in 14" :key="days" :value="days">{{days}} d</option>
                  </select>
                </label>
                <details v-if="!device.offline && snapshot.overlay_readable.includes(device.id)" class="advanced device-options">
                  <summary>Más opciones <ChevronDown :size="14"/></summary>
                  <label class="field">Aviso de batería baja
                    <select v-if="device.level?.tier!==undefined" :value="prefs(device.id).threshold ?? ''" @change="setThreshold(device,$event.target.value)"><option value="">General</option><option v-for="(title,i) in labels" :key="title" :value="i">{{title}}</option></select>
                    <input v-else type="number" min="0" max="100" placeholder="General" :value="prefs(device.id).threshold" @change="setThreshold(device,$event.target.value)"/>
                  </label>
                  <button type="button" class="button hide-device" @click="deviceOption(device.id,'hidden',true)">Ocultar dispositivo</button>
                </details>
                <button v-else type="button" class="button hide-device" @click="deviceOption(device.id,'hidden',true)">Ocultar dispositivo</button>
              </div>
            </details>
          </div>
        </section>
      </template>

      <template v-else-if="page==='discover'">
        <header class="view-heading">
          <div><h1>{{setup?'Configurar dispositivo':'Añadir dispositivo'}}</h1><p aria-live="polite">{{setup?setup.name:'Elige un dispositivo para seguir su batería.'}}</p></div>
          <button v-if="setup" @click="setup=null"><ArrowLeft :size="14"/> Volver</button>
          <button v-else :disabled="!ready || searching" @click="search(true)"><RefreshCw :size="14" :class="{spinning:searching}"/> Volver a buscar</button>
        </header>
        <SetupCalibration v-if="setup" :device="setup" :native="native" @save="configuration=>addDevice(setup,configuration)"/>
        <section v-else class="discover" aria-label="Dispositivos encontrados" :aria-busy="searching">
          <div v-for="device in foundDevices" :key="device.id" class="discover-row card">
            <DeviceIcon :row="device" :size="20"/>
            <div>
              <div class="discover-title"><strong>{{name(device)}}</strong><span v-if="device.supported && !receiverOnly(device)" class="compatibility">Compatible</span></div>
              <small v-if="receiverOnly(device)">Receptor conectado · Enciende los audífonos y vuelve a buscar.</small>
              <small v-else>{{device.manufacturer || (device.connection==='bluetooth'?'Bluetooth':sources[device.source]) || 'HID'}}{{device.channels?' · '+device.channels+(device.channels===1?' canal':' canales'):''}}</small>
            </div>
            <small v-if="receiverOnly(device)">Sin lectura</small>
            <button v-else-if="device.supported" class="primary" :disabled="searching" @click="addDevice(device)">Añadir</button>
            <button v-else class="primary" :disabled="searching" @click="beginSetup(device)">Configurar</button>
          </div>
          <div v-if="!foundDevices.length" class="empty">
            <h2>{{searching?'Buscando dispositivos…':'No hay dispositivos nuevos'}}</h2>
            <p v-if="!searching">Conecta un dispositivo y pulsa «Volver a buscar».</p>
            <button v-if="native && !searching" @click="action('bluetooth_settings')"><Bluetooth :size="14"/> Abrir Bluetooth de Windows</button>
          </div>
        </section>
      </template>

      <template v-else-if="page==='history'">
        <header class="view-heading"><h1>Historial</h1></header>
        <History :native="native" :enabled="settings.history" :on-error="report" :revision="historyRevision" :initial-device="historyDevice" :initial-days="historyDays"/>
      </template>

      <template v-else>
        <header class="view-heading"><h1>Ajustes</h1></header>
        <div class="settings-layout">
        <div class="settings-column">

        <h2 class="group-label">Apariencia</h2>
        <section class="card settings-card">
          <SettingRow title="Tema" hint="Igual que el sistema o un modo fijo.">
            <Segmented v-model="profile.theme.mode" label="Tema" :options="[['system','Sistema'],['light','Claro'],['dark','Oscuro']]"/>
          </SettingRow>
          <SettingRow title="Idioma" hint="Idioma de la interfaz."><span class="locale-value" lang="es">Español</span></SettingRow>
          <SettingRow title="Tamaño de las tarjetas" hint="Tarjetas detalladas o una cuadrícula compacta.">
            <Segmented v-model="settings.compact_cards" label="Tamaño de las tarjetas" :options="[[false,'Detalladas'],[true,'Compactas']]"/>
          </SettingRow>
          <SettingRow title="Orden de los dispositivos" hint="Primero los más urgentes, o arrastra las tarjetas a tu orden.">
            <Segmented v-model="settings.manual_order" label="Orden de los dispositivos" :options="[[false,'Más urgentes'],[true,'Mi orden']]"/>
          </SettingRow>
          <SettingRow title="Reducir animaciones" hint="Desactiva las transiciones y el resaltado al pasar el ratón.">
            <SwitchControl v-model="settings.reduce_motion" label="Reducir animaciones"/>
          </SettingRow>
        </section>

        <h2 class="group-label">Indicador flotante</h2>
        <section class="card settings-card indicator-section">
          <div class="section-heading settings-row">
            <span class="minor-icon"><Monitor :size="18"/></span>
            <div class="settings-label"><strong>Mostrar dispositivos conectados</strong><small>{{snapshot.demo?'Datos de ejemplo':'Usa el modo sin bordes al jugar. ≈ indica un nivel estimado.'}}</small></div>
            <SwitchControl v-model="settings.enabled" label="Mostrar dispositivos conectados"/>
          </div>
          <div class="settings-row quick-actions">
            <button @click="action('demo',snapshot.demo?'0':'2')">{{snapshot.demo?'Cerrar prueba':'Probar indicador'}}</button>
            <button @click="action(snapshot.editing?'stop_edit':'edit')"><Move :size="15"/> {{snapshot.editing?'Terminar edición':'Mover'}}</button>
          </div>
          <SettingRow title="Estilo">
            <Segmented v-model="profile.style" label="Estilo del indicador" :options="[[0,'Compacto'],[1,'Detallado'],[2,'Minimalista']]"/>
          </SettingRow>
          <SettingRow title="Orientación">
            <Segmented v-model="profile.horizontal" label="Orientación" :options="[[false,'Vertical'],[true,'Horizontal']]"/>
          </SettingRow>
          <SettingRow title="Tamaño">
            <Segmented v-model="profile.size" label="Tamaño" :options="sizeOptions"/>
          </SettingRow>
          <SettingRow title="Solo mandos"><SwitchControl v-model="profile.controllers" label="Solo mandos"/></SettingRow>
          <SettingRow title="Opacidad">
            <span class="stepper"><input aria-label="Opacidad" type="number" min="10" max="100" :value="profile.opacity" @change="setNumber(profile,'opacity',$event,10,100)"/> %</span>
          </SettingRow>
          <SettingRow title="Opacidad inteligente" hint="Sube la opacidad al 100 % cuando la batería esté baja.">
            <SwitchControl v-model="profile.smart" label="Opacidad inteligente"/>
          </SettingRow>
          <SettingRow title="Modo de juego automático" hint="Muestra el indicador cuando la ventana activa ocupa toda la pantalla.">
            <SwitchControl v-model="settings.overlay_game" label="Modo de juego automático"/>
          </SettingRow>
          <SettingRow :title="'Mostrar u ocultar con '+(settings.shortcut || 'el atajo configurado')">
            <SwitchControl v-model="settings.shortcut_enabled" label="Activar el atajo del indicador"/>
          </SettingRow>
          <div class="settings-row overlay-choices">
            <strong>Dispositivos del indicador</strong>
            <small>Tu selección se conserva al desconectar un dispositivo.</small>
            <small v-if="settings.enabled && settings.overlay_game && !snapshot.fullscreen">El modo de juego oculta el indicador hasta que una ventana ocupe la pantalla.</small>
            <p v-if="!selectableDevices.length">No hay dispositivos añadidos y conectados.</p>
            <div v-else class="device-choices">
              <label v-for="device in selectableDevices" :key="device.id">
                <input type="checkbox" :checked="!profile.excluded.includes(device.id)" @change="profile.excluded=selected(profile.excluded,device.id,!$event.target.checked)"/>
                {{name(device)}}
                <small v-if="!snapshot.overlay_readable.includes(device.id)">{{levelText(device.level)}}</small>
                <small v-else-if="profile.controllers && device.category!=='controller'">Filtrado por Solo mandos</small>
              </label>
            </div>
          </div>
          <details class="settings-details">
            <summary>Posición y visibilidad <ChevronDown :size="14"/></summary>
            <div class="settings-detail-body">
              <label class="field">Atajo del indicador<span class="inline"><input v-model.trim="shortcutDraft" maxlength="40" placeholder="Ctrl+Alt+B" @keyup.enter="settings.shortcut=shortcutDraft"/><button @click="settings.shortcut=shortcutDraft">Aplicar</button></span></label>
              <div class="field-grid">
                <label>Elemento<select v-model="placementKey"><option value="group">Grupo</option><option v-for="id in profile.detached" :key="id" :value="id">{{prefs(id).alias || snapshot.devices.find(d=>d.id===id)?.name || id}}</option></select></label>
                <label>Pantalla<select :value="position.monitor" @change="setMonitor($event.target.value)">
                  <option value="">Pantalla principal</option>
                  <option v-if="position.monitor && !snapshot.screens.some(s=>s.id===position.monitor)" :value="position.monitor">Pantalla guardada · desconectada</option>
                  <option v-for="screen in snapshot.screens" :key="screen.id" :value="screen.id">{{screen.name}}</option>
                </select></label>
              </div>
              <div class="actions">
                <button v-for="[x,y,title] in corners" :key="title" :aria-pressed="x in position.x && y in position.y" @click="chooseCorner(x,y)">{{title}}</button>
                <button @click="resetPosition">Restablecer posición</button>
              </div>
              <div v-for="device in selectableDevices" :key="device.id" class="widget-row">
                <span>{{name(device)}}</span><button @click="moveWidget(device.id,!profile.detached.includes(device.id))">{{profile.detached.includes(device.id)?'Agrupar':'Separar widget'}}</button>
              </div>
              <div class="preview" v-if="previewRows.length"><Indicator :rows="previewRows" :profile="profile" :opacity="previewOpacity"/></div>
            </div>
          </details>
        </section>

        </div>
        <div class="settings-column">
        <h2 class="group-label">Notificaciones</h2>
        <section class="card settings-card">
          <SettingRow title="Avisos de batería baja" hint="Avisa cuando un dispositivo baja del umbral.">
            <SwitchControl v-model="profile.alerts" label="Avisos de batería baja"/>
          </SettingRow>
          <SettingRow title="Umbral de aviso" hint="Avisa a este nivel o por debajo." :disabled="!profile.alerts">
            <span class="stepper"><input aria-label="Umbral de aviso" type="number" min="0" max="100" :disabled="!profile.alerts" :value="profile.threshold" @change="setNumber(profile,'threshold',$event,0,100)"/> %</span>
          </SettingRow>
          <SettingRow title="Prueba de batería baja">
            <button :disabled="!ready" @click="action('preview_low_battery')">Probar notificación</button>
          </SettingRow>
          <SettingRow title="Aviso de carga" hint="Avisa cuando un dispositivo empieza a cargar."><SwitchControl v-model="settings.notify_charging" label="Aviso de carga"/></SettingRow>
          <SettingRow title="Aviso de carga completa" hint="Avisa cuando un dispositivo termina de cargar."><SwitchControl v-model="settings.notify_charged" label="Aviso de carga completa"/></SettingRow>
          <SettingRow title="Aviso de lectura antigua" hint="Avisa si se pasa mucho tiempo sin una lectura. Usa el historial local." :disabled="!settings.history">
            <SwitchControl v-model="settings.notify_stale" label="Aviso de lectura antigua" :disabled="!settings.history"/>
          </SettingRow>
          <SettingRow title="Avisar después de" :disabled="!settings.history || !settings.notify_stale">
            <span class="stepper"><input aria-label="Días hasta el aviso" type="number" min="1" max="14" :disabled="!settings.history || !settings.notify_stale" :value="settings.stale_days" @change="setNumber(settings,'stale_days',$event,1,14)"/> días</span>
          </SettingRow>
          <div v-if="snapshot.notices.length" class="settings-row recent-notices">
            <div><strong>Avisos recientes</strong><small v-for="(item,i) in snapshot.notices.slice(-3).reverse()" :key="i">{{item}}</small></div>
          </div>
        </section>

        <h2 class="group-label">Inicio</h2>
        <section class="card settings-card">
          <SettingRow title="Abrir al iniciar sesión" hint="Abre la aplicación al iniciar Windows."><SwitchControl v-model="settings.startup" label="Abrir al iniciar sesión"/></SettingRow>
          <SettingRow title="Iniciar minimizado" hint="Empieza en la bandeja, sin ventana." :disabled="!settings.startup"><SwitchControl v-model="settings.startup_minimized" label="Iniciar minimizado" :disabled="!settings.startup"/></SettingRow>
          <SettingRow title="Seguir al cerrar la ventana" hint="Mantiene el indicador y las lecturas activos en segundo plano."><SwitchControl v-model="settings.tray_close" label="Seguir al cerrar la ventana"/></SettingRow>
        </section>

        <h2 class="group-label">Vigilancia de dispositivos</h2>
        <section class="card settings-card">
          <SettingRow title="Intervalo de actualización" hint="Frecuencia de lectura para Bluetooth, USB y otros periféricos.">
            <span class="stepper"><input aria-label="Intervalo de actualización de dispositivos" type="number" min="10" max="60" :value="settings.poll_devices_secs" @change="setNumber(settings,'poll_devices_secs',$event,10,60)"/> s</span>
          </SettingRow>
          <SettingRow title="Lecturas Bluetooth"><SwitchControl v-model="settings.bluetooth" label="Lecturas Bluetooth"/></SettingRow>
        </section>

        <h2 class="group-label">Vigilancia de XInput</h2>
        <section class="card settings-card">
          <SettingRow title="Intervalo de XInput" hint="Frecuencia de lectura para mandos Xbox compatibles con XInput.">
            <span class="stepper"><input aria-label="Intervalo de XInput" type="number" min="2" max="60" :value="settings.poll_secs" @change="setNumber(settings,'poll_secs',$event,2,60)"/> s</span>
          </SettingRow>
          <SettingRow title="Umbral de batería baja" hint="XInput informa por niveles de carga.">
            <select v-model.number="profile.tier_threshold" aria-label="Umbral de batería baja de XInput"><option v-for="(title,i) in labels" :key="title" :value="i">{{title}}</option></select>
          </SettingRow>
        </section>

        <h2 class="group-label">Ayuda</h2>
        <section class="card settings-card">
          <SettingRow title="Buscar problemas" hint="Repite la detección y comprueba las lecturas de tus dispositivos.">
            <button :disabled="searching" @click="checkDevice">{{searching?'Comprobando…':'Comprobar'}}</button>
          </SettingRow>
          <div v-if="diagnostic" class="settings-row recent-notices">
            <div><strong>{{selectableDevices.length}} dispositivos disponibles para el indicador</strong><small>{{snapshot.diagnostic?.sqlite?'Historial local disponible':'Historial local no disponible'}}</small><small class="path">{{snapshot.diagnostic?.data_path}}</small></div>
          </div>
          <details class="settings-details">
            <summary>Historial <ChevronDown :size="14"/></summary>
            <div class="settings-detail-body">
              <label class="check-line"><input type="checkbox" v-model="settings.history"/> Guardar lecturas de batería</label>
              <label class="field">Retención (días)<input type="number" min="7" max="365" :value="settings.retention" @change="setNumber(settings,'retention',$event,7,365)"/></label>
              <button @click="openHistory()">Abrir historial</button>
            </div>
          </details>
        </section>

        </div>
        </div>
        <footer class="settings-footer">
          <div>
            <h2>Acerca de</h2>
            <p>{{appName}} · Versión {{snapshot.diagnostic?.version || '0.5.0'}}</p>
          </div>
          <button v-if="native" @click="action('quit')">Salir de {{appName}}</button>
        </footer>
      </template>
      </div>
    </main>
    <div v-if="batteryToast" class="battery-toast" role="status" aria-live="polite">
      <span class="battery-toast-icon"><BatteryLow :size="23" aria-hidden="true"/></span>
      <div><strong>Batería baja</strong><p>{{batteryToast.name}} · {{levelText(batteryToast.level)}}</p><small v-if="batteryToast.preview">Notificación de prueba</small></div>
      <button type="button" aria-label="Cerrar notificación" @click="closeBatteryToast"><X :size="16"/></button>
    </div>
  </div>
</template>
