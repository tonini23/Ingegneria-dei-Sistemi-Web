export interface Utente {
    Id: number;
    Nome: string;
    Cognome: string;
    Matricola: number; 
    Email: string;
    Ruolo?: 'user' | 'admin';
}

export interface Materia {
    Id: number;
    Nome: string;
    Corso: string;
}


export interface Prenotazione {
    Id: number;        
    Data: string;      
    Ora: string;       
    Localita: string;  
    id_materia?: number;
    materia_nome?: string; 
    nome_studente?: string;    
    cognome_studente?: string; 
    nome_tutor?: string;    
    cognome_tutor?: string; 
    tutor_nome?: string;
    tutor_cognome?: string;
    id_tutor: number;
    id_studente: number | null;
    matchPercentage?: number;
}
