<script setup lang="ts">
import { ref } from 'vue';
import axios from 'axios';

const selectedFile = ref<File | null>(null);
const uploadMsg = ref('');
const uploadErr = ref('');
const downloadUrl = ref('');
const externalUrl = ref('https://jsonplaceholder.typicode.com/todos/1');
const externalRes = ref('');
const externalErr = ref('');

const onFileChange = (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
        selectedFile.value = target.files[0];
    }
};

const caricaFile = async () => {
    uploadMsg.value = '';
    uploadErr.value = '';
    downloadUrl.value = '';

    if (!selectedFile.value) {
        uploadErr.value = 'Seleziona un file PNG, JPEG o PDF.';
        return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
        try {
            const base64 = (reader.result as string).split(',')[1] || '';
            const res = await axios.post('/api/upload', {
                filename: selectedFile.value?.name,
                content: base64,
            });
            uploadMsg.value = `${res.data.message} (SHA-256: ${res.data.file.sha256})`;
            downloadUrl.value = res.data.file.downloadPath;
        } catch (err: any) {
            uploadErr.value = err.response?.data?.message || 'Errore durante il caricamento del file.';
        }
    };
    reader.readAsDataURL(selectedFile.value);
};

const chiamaApi = async () => {
    externalRes.value = '';
    externalErr.value = '';
    try {
        const res = await axios.post('/api/servizi/esterno', { url: externalUrl.value });
        externalRes.value = JSON.stringify(res.data, null, 2);
    } catch (err: any) {
        externalErr.value = err.response?.data?.message || 'Errore nella chiamata al servizio esterno.';
    }
};
</script>

<template>
    <div class="container mt-4">
        <h2>Servizi Aggiuntivi</h2>

        <div class="card p-3 mt-3">
            <h5>Caricamento File (PNG, JPEG o PDF — max 2 MB)</h5>
            <input
                type="file"
                class="form-control mb-2"
                accept=".png,.jpg,.jpeg,.pdf"
                @change="onFileChange"
            />
            <button class="btn btn-primary" @click="caricaFile">Carica</button>
            <div v-if="uploadMsg" class="alert alert-success mt-2">
                {{ uploadMsg }}
                <div v-if="downloadUrl" class="mt-1">
                    <a :href="downloadUrl" class="alert-link">Scarica file verificato</a>
                </div>
            </div>
            <div v-if="uploadErr" class="alert alert-danger mt-2">{{ uploadErr }}</div>
        </div>

        <div class="card p-3 mt-3">
            <h5>Integrazione API Esterna (solo host HTTPS consentiti)</h5>
            <input v-model="externalUrl" type="text" class="form-control mb-2" placeholder="URL servizio esterno" />
            <button class="btn btn-secondary" @click="chiamaApi">Invia Richiesta</button>
            <div v-if="externalErr" class="alert alert-danger mt-2">{{ externalErr }}</div>
            <pre v-if="externalRes" class="mt-2 bg-light p-2">{{ externalRes }}</pre>
        </div>
    </div>
</template>
