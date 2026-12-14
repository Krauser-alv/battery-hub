<script setup>
import {nextTick,ref,useId} from 'vue'
import DeviceIcon from './DeviceIcon.vue'
import {kinds} from './model.js'

defineProps({device:Object,name:String})
const model=defineModel({type:String,default:''})
const panelId=useId(),open=ref(false),trigger=ref(null),panel=ref(null)
const options=[['','Según dispositivo'],...Object.entries(kinds)]

async function toggle(){
  open.value=!open.value
  if(open.value){
    await nextTick()
    panel.value?.querySelector('[aria-pressed="true"]')?.focus()
  }
}
function close(){
  open.value=false
  trigger.value?.focus()
}
function choose(icon){
  model.value=icon
  close()
}
function leave(event){
  if(!event.currentTarget.contains(event.relatedTarget)) open.value=false
}
</script>

<template>
  <span class="icon-picker" @focusout="leave" @keydown.esc.stop.prevent="close">
    <button ref="trigger" type="button" class="device-icon icon-trigger" :aria-label="'Cambiar icono de '+name" title="Cambiar icono"
      :aria-expanded="open" :aria-controls="open?panelId:undefined" @click.stop.prevent="toggle" @dragstart.stop.prevent>
      <DeviceIcon :row="{category:device.category,icon:model}" :size="15"/>
    </button>
    <span v-if="open" :id="panelId" ref="panel" class="icon-options" role="group" aria-label="Iconos del dispositivo" @click.stop>
      <button v-for="[icon,label] in options" :key="icon" type="button" :aria-pressed="model===icon" @click.stop.prevent="choose(icon)">
        <DeviceIcon :row="{category:device.category,icon}" :size="16"/> {{label}}
      </button>
    </span>
  </span>
</template>
