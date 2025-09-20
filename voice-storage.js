/**
 * Sistema de armazenamento e gerenciamento de vozes para o aplicativo
 * Utiliza IndexedDB para armazenar arquivos de voz localmente no dispositivo
 */

class VoiceStorage {
  constructor() {
    this.dbName = 'voiceStorageDB';
    this.storeName = 'voices';
    this.dbVersion = 1;
    this.db = null;
    this.defaultVoices = [
      {
        id: 'multilingual-thalita',
        name: 'Microsoft ThalitaMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/thalita-multilingual.mp3',
        lang: 'pt-BR'
      },
      {
        id: 'multilingual-florian',
        name: 'Microsoft FlorianMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/florian-multilingual.mp3',
        lang: 'de-DE'
      },
      {
        id: 'multilingual-seraphina',
        name: 'Microsoft SeraphinaMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/seraphina-multilingual.mp3',
        lang: 'de-DE'
      },
      {
        id: 'multilingual-william',
        name: 'Microsoft WilliamMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/william-multilingual.mp3',
        lang: 'en-AU'
      },
      {
        id: 'multilingual-andrew',
        name: 'Microsoft AndrewMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/andrew-multilingual.mp3',
        lang: 'en-US'
      },
      {
        id: 'multilingual-ava',
        name: 'Microsoft AvaMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/ava-multilingual.mp3',
        lang: 'en-US'
      },
      {
        id: 'multilingual-brian',
        name: 'Microsoft BrianMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/brian-multilingual.mp3',
        lang: 'en-US'
      },
      {
        id: 'multilingual-emma',
        name: 'Microsoft EmmaMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/emma-multilingual.mp3',
        lang: 'en-US'
      },
      {
        id: 'multilingual-remy',
        name: 'Microsoft RemyMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/remy-multilingual.mp3',
        lang: 'fr-FR'
      },
      {
        id: 'multilingual-vivienne',
        name: 'Microsoft VivienneMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/vivienne-multilingual.mp3',
        lang: 'fr-FR'
      },
      {
        id: 'multilingual-giuseppe',
        name: 'Microsoft GiuseppeMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/giuseppe-multilingual.mp3',
        lang: 'it-IT'
      },
      {
        id: 'multilingual-hyunsu',
        name: 'Microsoft HyunsuMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/hyunsu-multilingual.mp3',
        lang: 'ko-KR'
      },
      {
        id: 'multilingual-antonio',
        name: 'Microsoft AntonioMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/antonio-multilingual.mp3',
        lang: 'pt-BR'
      },
      {
        id: 'multilingual-francisca',
        name: 'Microsoft FranciscaMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/francisca-multilingual.mp3',
        lang: 'pt-BR'
      },
      {
        id: 'multilingual-raquel',
        name: 'Microsoft RaquelMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/raquel-multilingual.mp3',
        lang: 'pt-PT'
      },
      {
        id: 'multilingual-yunjian',
        name: 'Microsoft YunjianMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/yunjian-multilingual.mp3',
        lang: 'zh-CN'
      },
      {
        id: 'multilingual-yunxia',
        name: 'Microsoft YunxiaMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/yunxia-multilingual.mp3',
        lang: 'zh-CN'
      },
      {
        id: 'multilingual-yunyang',
        name: 'Microsoft YunyangMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/yunyang-multilingual.mp3',
        lang: 'zh-CN'
      },
      {
        id: 'multilingual-zhiwei',
        name: 'Microsoft ZhiweiMultilingual Online (Natural)',
        type: 'multilingual',
        url: './vozes/zhiwei-multilingual.mp3',
        lang: 'zh-CN'
      }
    
    ];
    this.ready = this.initDB();
  }

  async initDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        console.error("Seu navegador não suporta IndexedDB");
        reject("IndexedDB não suportado");
        return;
      }

      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = (event) => {
        console.error('Erro ao abrir o banco de dados:', event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        console.log('Banco de dados aberto com sucesso');
        this.loadDefaultVoices().then(() => {
          resolve();
        }).catch(error => {
          console.warn('Aviso ao carregar vozes padrão:', error);
          resolve(); // Continua mesmo se houver erro ao carregar vozes padrão
        });
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' });
          store.createIndex('name', 'name', { unique: false });
          store.createIndex('type', 'type', { unique: false });
          console.log('Object store criado');
        }
      };
    });
  }
  
  async loadDefaultVoices() {
    console.log('Carregando vozes padrão...');
    
    for (const voiceInfo of this.defaultVoices) {
      try {
        // Verifica se a voz já existe
        const existingVoice = await this.getVoice(voiceInfo.id);
        if (existingVoice) {
          console.log(`Voz ${voiceInfo.name} já está carregada`);
          continue;
        }

        const response = await fetch(voiceInfo.url);
        if (!response.ok) {
          throw new Error(`Erro ao baixar voz: ${response.status}`);
        }
        
        const arrayBuffer = await response.arrayBuffer();
        const voice = {
          id: voiceInfo.id,
          name: voiceInfo.name,
          type: voiceInfo.type,
          data: arrayBuffer
        };
        
        if (voiceInfo.lang) {
          voice.lang = voiceInfo.lang;
        }
        
        await this.addVoice(voice);
        console.log(`Voz padrão carregada: ${voiceInfo.name}`);
      } catch (error) {
        console.error(`Erro ao carregar voz padrão ${voiceInfo.name}:`, error);
      }
    }
  }

  async ensureDBReady() {
    if (!this.db) {
      await this.ready;
    }
  }

  async addVoice(voice) {
    await this.ensureDBReady();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.add(voice);
      
      request.onsuccess = () => {
        console.log('Voz adicionada com sucesso');
        resolve(voice.id);
      };
      
      request.onerror = (event) => {
        console.error('Erro ao adicionar voz:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async getVoice(id) {
    await this.ensureDBReady();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.get(id);
      
      request.onsuccess = () => {
        resolve(request.result);
      };
      
      request.onerror = (event) => {
        console.error('Erro ao buscar voz:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async getAllVoices() {
    await this.ensureDBReady();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.getAll();
      
      request.onsuccess = () => {
        resolve(request.result);
      };
      
      request.onerror = (event) => {
        console.error('Erro ao buscar todas as vozes:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async deleteVoice(id) {
    await this.ensureDBReady();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      
      const request = store.delete(id);
      
      request.onsuccess = () => {
        console.log('Voz removida com sucesso');
        resolve();
      };
      
      request.onerror = (event) => {
        console.error('Erro ao remover voz:', event.target.error);
        reject(event.target.error);
      };
    });
  }
}

class VoiceSynthesizer {
  constructor(voiceStorage) {
    this.voiceStorage = voiceStorage;
    this.audioContext = null;
    this.audioSource = null;
    this.audioBuffer = null;
    this.startTime = 0;
    this.pauseTime = 0;
    this.isPaused = false;
    this.isPlaying = false;
    this.importedVoices = [];
  }

  async initAudioContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this.audioContext;
  }

  async loadImportedVoices() {
    try {
      this.importedVoices = await this.voiceStorage.getAllVoices();
      return this.importedVoices;
    } catch (error) {
      console.error("Erro ao carregar vozes importadas:", error);
      return [];
    }
  }
  
  async loadVoice(voice) {
    await this.initAudioContext();
    
    try {
      // Verificar se a voz tem dados de áudio
      if (!voice || !voice.data) {
        throw new Error('Dados de voz inválidos');
      }
      
      // Decodificar o ArrayBuffer para AudioBuffer
      this.audioBuffer = await this.audioContext.decodeAudioData(voice.data);
      console.log('Voz carregada com sucesso');
      return true;
    } catch (error) {
      console.error('Erro ao carregar voz:', error);
      throw error;
    }
  }

  async playImportedVoice(id, text) {
    try {
      await this.initAudioContext();
      const voice = await this.voiceStorage.getVoice(id);
      
      if (!voice) {
        throw new Error("Voz não encontrada");
      }
      
      await this.loadVoice(voice);
      return await this.speak(text);
    } catch (error) {
      console.error("Erro ao reproduzir voz importada:", error);
      return false;
    }
  }
  
  async speak(text) {
    if (!this.audioBuffer) {
      throw new Error('Nenhuma voz carregada');
    }
    
    // Parar qualquer reprodução atual
    this.stop();
    
    // Criar nova fonte de áudio
    this.audioSource = this.audioContext.createBufferSource();
    this.audioSource.buffer = this.audioBuffer;
    this.audioSource.connect(this.audioContext.destination);
    
    // Iniciar reprodução
    this.startTime = this.audioContext.currentTime;
    this.audioSource.start();
    this.isPlaying = true;
    this.isPaused = false;
    
    // Retornar uma Promise que resolve quando o áudio terminar
    return new Promise((resolve) => {
      this.audioSource.onended = () => {
        this.isPlaying = false;
        resolve(true);
      };
    });
  }

  pause() {
    if (!this.isPlaying || this.isPaused) return;
    
    // Calcular o tempo atual de reprodução
    this.pauseTime = this.audioContext.currentTime - this.startTime;
    
    // Parar a reprodução atual
    this.audioSource.stop();
    this.isPaused = true;
    this.isPlaying = false;
  }

  resume() {
    if (!this.isPaused) return;
    
    // Criar nova fonte de áudio
    this.audioSource = this.audioContext.createBufferSource();
    this.audioSource.buffer = this.audioBuffer;
    this.audioSource.connect(this.audioContext.destination);
    
    // Iniciar a partir do ponto onde pausou
    this.startTime = this.audioContext.currentTime - this.pauseTime;
    this.audioSource.start(0, this.pauseTime);
    this.isPlaying = true;
    this.isPaused = false;
  }

  stop() {
    if (this.audioSource) {
      try {
        this.audioSource.stop();
      } catch (e) {
        // Ignora erros se o áudio já estiver parado
      }
    }
    
    this.isPlaying = false;
    this.isPaused = false;
    this.pauseTime = 0;
  }
}

// Exporta as classes para uso global
window.VoiceStorage = VoiceStorage;
window.VoiceSynthesizer = VoiceSynthesizer;

// Adiciona suporte para interface responsiva em dispositivos móveis
document.addEventListener('DOMContentLoaded', () => {
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  
  if (isMobile) {
    document.body.classList.add('mobile-device');
    
    // Ajusta a interface para toque em dispositivos móveis
    const touchControls = document.querySelectorAll('.voice-control');
    touchControls.forEach(control => {
      control.classList.add('touch-friendly');
    });
  }
  
  // Inicializa o sistema de vozes
  const voiceStorage = new VoiceStorage();
  const voiceSynthesizer = new VoiceSynthesizer(voiceStorage);
  
  // Disponibiliza para acesso global
  window.voiceSystem = {
    storage: voiceStorage,
    synthesizer: voiceSynthesizer
  };
});