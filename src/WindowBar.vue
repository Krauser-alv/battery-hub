<script setup>
import {computed,onMounted,onUnmounted,ref} from 'vue'
import {isTauri} from '@tauri-apps/api/core'
import {getCurrentWindow} from '@tauri-apps/api/window'
import {Copy,Minus,Square,X} from 'lucide-vue-next'
import voltIcon from '../src-tauri/icons/icon.ico'

const emit=defineEmits(['error'])
const windowHandle=isTauri()?getCurrentWindow():null
const title=import.meta.env.DEV?'Volt (pruebas)':'Volt'
const maximized=ref(false)
const maximizeLabel=computed(()=>maximized.value?'Restaurar':'Maximizar')
let unlisten,resizeTimer

function control(action){
  windowHandle?.[action]().catch(error=>emit('error',error))
}

async function syncMaximized(){
  if(windowHandle) maximized.value=await windowHandle.isMaximized()
}

onMounted(async()=>{
  if(!windowHandle) return
  try {
    await syncMaximized()
    unlisten=await windowHandle.onResized(()=>{
      clearTimeout(resizeTimer)
      resizeTimer=setTimeout(()=>syncMaximized().catch(error=>emit('error',error)),70)
    })
  }catch(error){emit('error',error)}
})
onUnmounted(()=>{clearTimeout(resizeTimer);unlisten?.()})
</script>

<template>
  <header class="window-bar" data-tauri-drag-region>
    <img :src="voltIcon" alt="" draggable="false" data-tauri-drag-region/>
    <span data-tauri-drag-region>{{title}}</span>
    <div v-if="windowHandle" class="window-controls">
      <button type="button" title="Minimizar" aria-label="Minimizar" @click="control('minimize')"><Minus :size="13"/></button>
      <button type="button" :title="maximizeLabel" :aria-label="maximizeLabel" @click="control('toggleMaximize')">
        <component :is="maximized?Copy:Square" :size="12"/>
      </button>
      <button type="button" class="window-close" title="Cerrar" aria-label="Cerrar" @click="control('close')"><X :size="13"/></button>
    </div>
  </header>
</template>
