package main

// SGRH-Marávia 2.7 – aviso de pasta de dados em uso noutro computador (pasta partilhada na rede ou numa pen)
// Autor: Alberto Adélia Manhice

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync/atomic"
	"time"
)

var outroNaPasta atomic.Value // string: nome do outro computador

func ficheiroEmUso() string { return filepath.Join(dataDir, ".em_uso.json") }

func marcarEmUso() {
	host := nomeComputador()
	ler := func() {
		var m map[string]string
		if b, err := os.ReadFile(ficheiroEmUso()); err == nil && json.Unmarshal(b, &m) == nil {
			t, _ := time.ParseInLocation("2006-01-02T15:04:05", m["quando"], time.Local)
			if m["computador"] != "" && m["computador"] != host && time.Since(t) < 3*time.Minute {
				outroNaPasta.Store(m["computador"])
				return
			}
		}
		outroNaPasta.Store("")
	}
	ler()
	for {
		if v, _ := outroNaPasta.Load().(string); v == "" {
			b, _ := json.Marshal(map[string]string{"computador": host, "quando": nowISO(), "pid": itoa(os.Getpid())})
			_ = os.WriteFile(ficheiroEmUso(), b, permFile)
		}
		time.Sleep(60 * time.Second)
		ler()
	}
}

func pastaEmUsoPor() string { v, _ := outroNaPasta.Load().(string); return v }
