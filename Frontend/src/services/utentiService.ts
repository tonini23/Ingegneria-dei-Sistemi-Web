import axios from "axios";
import { Utente } from "../types";

export const utentiService = {
  async getAllUtenti(): Promise<Utente[]> {
    const response = await axios.get<Utente[]>("/api/utenti");
    return response.data;
  },
};
