import axios from "axios";
import { Prenotazione } from "../types";

interface AddPrenotazioneRequest {
  data: string;
  ora: string;
  localita: string;
  id_materia: number;
}

interface CercaDisponibilitaRequest {
  data?: string;
  id_materia?: number;
  localita?: string;
}

export const prenotazioniService = {
  async getPrenotazioniByUtente(id: number): Promise<Prenotazione[]> {
    const response = await axios.get<Prenotazione[]>(`/api/prenotazioni/${id}`);
    return response.data;
  },

  async addPrenotazione(data: AddPrenotazioneRequest): Promise<{ message: string }> {
    const response = await axios.post<{ message: string }>("/api/prenotazioni", data);
    return response.data;
  },

  async deletePrenotazione(id: number): Promise<{ message: string }> {
    const response = await axios.delete<{ message: string }>(`/api/prenotazioni/${id}`);
    return response.data;
  },

  async cercaDisponibilita(params: CercaDisponibilitaRequest): Promise<Prenotazione[]> {
    const response = await axios.get<Prenotazione[]>("/api/disponibilita/cerca", {
      params,
    });
    return response.data;
  },
};
