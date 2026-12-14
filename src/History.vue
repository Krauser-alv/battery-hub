<script setup>
import {computed,onMounted,ref,watch} from 'vue'
import {invoke} from '@tauri-apps/api/core'
import {Download,Trash2,History as HistoryIcon} from 'lucide-vue-next'
import {csv,download,labels,sources} from './model.js'
const props=defineProps({native:Boolean, enabled:Boolean, onError:Function, revision:Number,initialDevice:{type:String,default:''}})
const device=ref(props.initialDevice),days=ref(30),confirm=ref(''),view=ref({devices:[],points:[],sessions:0,hours:0})
let request=0
async function load(){
  if (!props.native) return
  const id=++request
  try {
    const result=await invoke('history_view',{device:device.value||null,days:days.value})
    if(id===request) view.value=result
  }catch(error){props.onError(error)}
}
onMounted(load)
watch([device,days,()=>props.revision],load)
const series=computed(()=>{
  const all=view.value.points
  if (!device.value || !all.length) return null
  const range=Math.max(1,all.at(-1).until-all[0].at)
  const kind=all.at(-1).kind
  const matching=all.filter(p=>p.kind===kind)
  const segments=[]
  for(const p of matching){
    const x=12+(p.at-all[0].at)/range*576
    const end=12+(p.until-all[0].at)/range*576
    const y=108-(p.level/(kind==='tier'?3:100))*96
    if(segments.at(-1)?.id!==p.session) segments.push({id:p.session,path:[],charging:p.charging})
    segments.at(-1).path.push([x,y],[end,y])
  }
  return {kind,segments,from:new Date(all[0].at*1000),end:new Date(all.at(-1).until*1000)}
})
async function mutate(kind,all=false){
  try {
    await invoke('history_action',{kind,device:all?null:device.value||null})
    confirm.value=''
    await load()
  } catch (error){props.onError(error)}
}
</script>
<template>
  <section class="card">
    <div class="section-heading"><div><h2>Sesiones de batería</h2><p>Lecturas guardadas en este equipo.</p></div><HistoryIcon aria-hidden="true"/></div>
    <div class="field-grid">
      <label>Dispositivo<select v-model="device"><option value="">Todos los dispositivos</option><option v-for="[id,name] in view.devices" :key="id" :value="id">{{name}}</option></select></label>
      <label>Periodo<select v-model.number="days"><option :value="7">7 días</option><option :value="30">30 días</option><option :value="90">90 días</option><option :value="365">365 días</option></select></label>
    </div>
    <p v-if="!enabled" role="status">El registro está pausado.</p>
    <div class="metrics"><div><strong>{{view.sessions}}</strong><span>Sesiones</span></div><div><strong>{{view.hours.toLocaleString('es-MX',{maximumFractionDigits:2})}} h</strong><span>Descarga observada</span></div></div>
    <div v-if="series" class="chart">
      <svg viewBox="0 0 600 120" role="img" :aria-label="series.kind==='tier'?'Niveles XInput por sesión':'Porcentaje de batería por sesión'">
        <path v-for="y in [12,44,76,108]" :key="y" :d="'M 12 '+y+' H 588'" class="chart-grid"/>
        <polyline v-for="g in series.segments" :key="g.id" :points="g.path.map(p=>p.join(',')).join(' ')" :class="{charging:g.charging}"/>
      </svg>
      <div class="chart-dates"><span>{{series.from.toLocaleDateString('es-MX')}}</span><span>{{series.end.toLocaleDateString('es-MX')}}</span></div>
      <small v-if="series.kind==='tier'">{{labels.join(' · ')}}</small>
    </div>
    <p v-else class="muted">{{view.points.length?'Elige un dispositivo para ver su curva.':'Aún no hay lecturas en este periodo.'}}</p>
    <div v-if="device" class="summary">
      <strong v-if="view.estimate">{{view.estimate.low_minutes}}–{{view.estimate.high_minutes}} min hasta {{view.estimate.target}}</strong>
      <strong v-else>Aprendiendo</strong>
      <p>{{view.estimate ? view.estimate.cycles+' ciclos comparables.' : 'Hacen falta ciclos comparables con transiciones observadas y una lectura activa.'}}</p>
      <p v-if="view.estimate?.evaluated">Evaluación temporal · {{view.estimate.evaluated}} ciclos · error mediano {{view.estimate.median_error_minutes}} min · cobertura {{view.estimate.interval_coverage}} %</p>
    </div>
    <div class="actions history-actions">
      <button :disabled="!view.points.length" @click="download('Volt-historial.csv','\ufeff'+csv(view.points),'text/csv;charset=utf-8')"><Download/> Exportar CSV</button>
      <button :disabled="!device || !native" @click="mutate('split')">Cambié las pilas</button>
      <button :disabled="!view.devices.length" @click="confirm=device?'device':'all'"><Trash2/> {{device?'Borrar dispositivo':'Borrar historial'}}</button>
    </div>
    <div v-if="confirm" class="summary" role="alert">
      <p>Se borrarán {{confirm==='device'?'las lecturas del dispositivo':'todas las lecturas guardadas'}} y sus estimaciones.</p>
      <div class="actions"><button class="danger" @click="mutate('clear',confirm==='all')">Confirmar borrado</button><button @click="confirm=''">Cancelar</button></div>
    </div>
    <details v-if="view.points.length" class="history-details"><summary>Lecturas recientes</summary>
      <div v-for="(p,i) in view.points.slice(-15).reverse()" :key="i" class="reading-line">
        <span>{{p.name}} <small>{{sources[p.source]||p.source}}</small></span>
        <strong>{{p.kind==='tier'?labels[p.level]:p.level+' %'}}{{p.charging?' · Cargando':''}}</strong>
        <time>{{new Date(p.at*1000).toLocaleString('es-MX')}}</time>
      </div>
    </details>
  </section>
</template>
