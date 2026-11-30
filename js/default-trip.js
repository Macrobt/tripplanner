// Default trip of the site: Portugal, August 2027 (organizer's itinerary, public).
// Generated from viaggi/portogallo-agosto-2027.json: if you change the trip and want it to become
// the default for everyone, regenerate this file. Whoever has a trip saved in their browser keeps theirs.

const TRIP = {
  "title": "Portogallo in agosto",
  "cities": [
    {
      "id": "lisbona",
      "name": "Lisbona",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "sintra",
      "name": "Sintra e Cascais",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "arrabida",
      "name": "Arrábida e Setúbal",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "ericeira",
      "name": "Ericeira e Óbidos",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "peniche",
      "name": "Peniche",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "nazare",
      "name": "Nazaré",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "coimbra",
      "name": "Coimbra e Aveiro",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    },
    {
      "id": "porto",
      "name": "Porto",
      "country": "Portogallo",
      "tz": "Europe/Lisbon"
    }
  ],
  "days": [
    {
      "date": "2027-08-01",
      "city": "lisbona",
      "stops": [
        {
          "time": "16:00",
          "name": "Arrivo a Lisbona",
          "kind": "place",
          "address": "Lisbona",
          "note": "Orario da confermare.",
          "transfer": {
            "mode": "metro",
            "minutes": 30
          },
          "id": "p1"
        },
        {
          "time": "20:00",
          "name": "Cena leggera",
          "kind": "food",
          "address": "Lisbona",
          "id": "p2"
        },
        {
          "time": "22:00",
          "name": "Notte a Lisbona",
          "kind": "hotel",
          "address": "Lisbona",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p3"
        }
      ]
    },
    {
      "date": "2027-08-02",
      "city": "lisbona",
      "stops": [
        {
          "time": "09:30",
          "name": "Alfama",
          "kind": "place",
          "address": "Largo do Chafariz de Dentro, Alfama",
          "lat": 38.7115,
          "lng": -9.128,
          "transfer": {
            "mode": "walk",
            "minutes": 15
          },
          "id": "p4"
        },
        {
          "time": "10:30",
          "name": "Castelo de São Jorge",
          "kind": "place",
          "address": "R. de Santa Cruz do Castelo, Lisbona",
          "lat": 38.7139,
          "lng": -9.1335,
          "transfer": {
            "mode": "walk",
            "minutes": 15
          },
          "id": "p5"
        },
        {
          "time": "13:00",
          "name": "Sé de Lisboa",
          "kind": "place",
          "address": "Largo da Sé, Lisbona",
          "lat": 38.7097,
          "lng": -9.1365,
          "transfer": {
            "mode": "walk",
            "minutes": 10
          },
          "id": "p6"
        },
        {
          "time": "17:30",
          "name": "Miradouros: Santa Luzia e Portas do Sol",
          "kind": "place",
          "address": "Largo Santa Luzia, Lisbona",
          "lat": 38.7118,
          "lng": -9.1302,
          "transfer": {
            "mode": "walk",
            "minutes": 30
          },
          "id": "p7"
        },
        {
          "time": "21:00",
          "name": "Serata al Bairro Alto",
          "kind": "food",
          "address": "Bairro Alto, Lisbona",
          "lat": 38.7128,
          "lng": -9.1446,
          "id": "p8"
        },
        {
          "time": "22:00",
          "name": "Notte a Lisbona",
          "kind": "hotel",
          "address": "Lisbona",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p9"
        }
      ]
    },
    {
      "date": "2027-08-03",
      "city": "lisbona",
      "stops": [
        {
          "time": "09:00",
          "name": "Pastéis de Belém",
          "kind": "food",
          "address": "R. de Belém 84-92, Lisbona",
          "lat": 38.6975,
          "lng": -9.2032,
          "transfer": {
            "mode": "walk",
            "minutes": 5
          },
          "id": "p10"
        },
        {
          "time": "09:45",
          "name": "Mosteiro dos Jerónimos",
          "kind": "place",
          "address": "Praça do Império, Lisbona",
          "lat": 38.6979,
          "lng": -9.2068,
          "transfer": {
            "mode": "walk",
            "minutes": 15
          },
          "id": "p11"
        },
        {
          "time": "12:00",
          "name": "Torre de Belém",
          "kind": "place",
          "address": "Av. Brasília, Lisbona",
          "lat": 38.6916,
          "lng": -9.216,
          "transfer": {
            "mode": "train",
            "minutes": 40,
            "label": "Tram 15E fino a Praça da Figueira"
          },
          "id": "p12"
        },
        {
          "time": "15:00",
          "name": "Tram 28 da Martim Moniz",
          "kind": "place",
          "address": "Largo Martim Moniz, Lisbona",
          "lat": 38.7168,
          "lng": -9.136,
          "transfer": {
            "mode": "train",
            "minutes": 30,
            "label": "Tram 28"
          },
          "id": "p13"
        },
        {
          "time": "16:30",
          "name": "Baixa e Praça do Comércio",
          "kind": "place",
          "address": "Praça do Comércio, Lisbona",
          "lat": 38.7075,
          "lng": -9.1364,
          "transfer": {
            "mode": "train",
            "minutes": 25,
            "label": "Tram 28"
          },
          "id": "p14"
        },
        {
          "time": "19:00",
          "name": "Food tour a Campo de Ourique",
          "kind": "food",
          "address": "Mercado de Campo de Ourique, Lisbona",
          "lat": 38.7179,
          "lng": -9.165,
          "id": "p15"
        },
        {
          "time": "22:00",
          "name": "Notte a Lisbona",
          "kind": "hotel",
          "address": "Lisbona",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p16"
        }
      ]
    },
    {
      "date": "2027-08-04",
      "city": "sintra",
      "stops": [
        {
          "time": "08:30",
          "name": "Ritiro auto a noleggio",
          "kind": "place",
          "address": "Lisbona",
          "note": "Luogo del ritiro da aggiungere.",
          "transfer": {
            "mode": "car",
            "minutes": 40
          },
          "id": "p17"
        },
        {
          "time": "10:00",
          "name": "Palácio da Pena",
          "kind": "place",
          "address": "Estrada da Pena, Sintra",
          "lat": 38.7876,
          "lng": -9.3906,
          "transfer": {
            "mode": "walk",
            "minutes": 10
          },
          "id": "p18"
        },
        {
          "time": "12:30",
          "name": "Castelo dos Mouros",
          "kind": "place",
          "address": "Sintra",
          "lat": 38.7925,
          "lng": -9.3894,
          "transfer": {
            "mode": "car",
            "minutes": 10
          },
          "id": "p19"
        },
        {
          "time": "14:30",
          "name": "Quinta da Regaleira",
          "kind": "place",
          "address": "R. Barbosa du Bocage 5, Sintra",
          "lat": 38.7963,
          "lng": -9.396,
          "transfer": {
            "mode": "car",
            "minutes": 25
          },
          "id": "p20"
        },
        {
          "time": "17:00",
          "name": "Cabo da Roca",
          "kind": "place",
          "address": "Estrada do Cabo da Roca, Colares",
          "lat": 38.7804,
          "lng": -9.4989,
          "transfer": {
            "mode": "car",
            "minutes": 25
          },
          "id": "p21"
        },
        {
          "time": "18:30",
          "name": "Cascais",
          "kind": "place",
          "address": "Cascais",
          "lat": 38.6979,
          "lng": -9.4215,
          "transfer": {
            "mode": "car",
            "minutes": 35
          },
          "id": "p22"
        },
        {
          "time": "22:00",
          "name": "Notte a Lisbona",
          "kind": "hotel",
          "address": "Lisbona",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p23"
        }
      ]
    },
    {
      "date": "2027-08-05",
      "city": "arrabida",
      "stops": [
        {
          "time": "09:30",
          "name": "Spiaggia di Portinho da Arrábida",
          "kind": "place",
          "address": "Portinho da Arrábida, Setúbal",
          "lat": 38.4807,
          "lng": -8.9788,
          "note": "Giornata di mare.",
          "transfer": {
            "mode": "car",
            "minutes": 30
          },
          "id": "p24"
        },
        {
          "time": "14:30",
          "name": "Sesimbra",
          "kind": "place",
          "address": "Sesimbra",
          "lat": 38.444,
          "lng": -9.1015,
          "transfer": {
            "mode": "car",
            "minutes": 35
          },
          "id": "p25"
        },
        {
          "time": "19:00",
          "name": "Setúbal: pesce e choco frito",
          "kind": "food",
          "address": "Setúbal",
          "lat": 38.5244,
          "lng": -8.8882,
          "id": "p26"
        },
        {
          "time": "22:00",
          "name": "Notte a Setúbal",
          "kind": "hotel",
          "address": "Setúbal",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p27"
        }
      ]
    },
    {
      "date": "2027-08-06",
      "city": "ericeira",
      "stops": [
        {
          "time": "09:30",
          "name": "Ericeira: borgo di pescatori e surf",
          "kind": "place",
          "address": "Ericeira",
          "lat": 38.9631,
          "lng": -9.4176,
          "transfer": {
            "mode": "car",
            "minutes": 50
          },
          "id": "p28"
        },
        {
          "time": "13:30",
          "name": "Óbidos e la ginja",
          "kind": "place",
          "address": "Óbidos",
          "lat": 39.3606,
          "lng": -9.1571,
          "transfer": {
            "mode": "car",
            "minutes": 30
          },
          "id": "p29"
        },
        {
          "time": "19:30",
          "name": "Tramonto a Cabo Carvoeiro",
          "kind": "place",
          "address": "Cabo Carvoeiro, Peniche",
          "lat": 39.3608,
          "lng": -9.4078,
          "id": "p30"
        },
        {
          "time": "22:00",
          "name": "Notte a Peniche",
          "kind": "hotel",
          "address": "Peniche",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p31"
        }
      ]
    },
    {
      "date": "2027-08-07",
      "city": "peniche",
      "stops": [
        {
          "time": "09:30",
          "name": "Gita alle isole Berlengas",
          "kind": "place",
          "address": "Porto di Peniche",
          "lat": 39.3539,
          "lng": -9.3781,
          "note": "Possibile solo da maggio a settembre: ad agosto si può fare.",
          "transfer": {
            "mode": "walk",
            "minutes": 10
          },
          "id": "p32"
        },
        {
          "time": "15:30",
          "name": "Fortezza di Peniche",
          "kind": "place",
          "address": "Campo da República, Peniche",
          "lat": 39.3541,
          "lng": -9.3816,
          "transfer": {
            "mode": "car",
            "minutes": 10
          },
          "id": "p33"
        },
        {
          "time": "16:30",
          "name": "Sentiero sulle scogliere",
          "kind": "place",
          "address": "Peniche",
          "lat": 39.3725,
          "lng": -9.378,
          "transfer": {
            "mode": "car",
            "minutes": 10
          },
          "id": "p34"
        },
        {
          "time": "18:00",
          "name": "Baleal: spiaggia e surf",
          "kind": "place",
          "address": "Baleal, Peniche",
          "lat": 39.3746,
          "lng": -9.3405,
          "note": "Giornata di mare.",
          "id": "p35"
        },
        {
          "time": "22:00",
          "name": "Notte a Peniche",
          "kind": "hotel",
          "address": "Peniche",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p36"
        }
      ]
    },
    {
      "date": "2027-08-08",
      "city": "nazare",
      "stops": [
        {
          "time": "10:00",
          "name": "Nazaré: Sítio, faro e Praia do Norte",
          "kind": "place",
          "address": "Sítio da Nazaré",
          "lat": 39.605,
          "lng": -9.073,
          "transfer": {
            "mode": "car",
            "minutes": 20
          },
          "id": "p37"
        },
        {
          "time": "15:00",
          "name": "Baia di São Martinho do Porto",
          "kind": "place",
          "address": "São Martinho do Porto",
          "lat": 39.513,
          "lng": -9.137,
          "note": "Baia a conchiglia, adatta al bagno.",
          "id": "p38"
        },
        {
          "time": "22:00",
          "name": "Notte a Nazaré o Leiria",
          "kind": "hotel",
          "address": "Nazaré o Leiria",
          "note": "Da decidere: Nazaré o Leiria. Alloggio da aggiungere.",
          "id": "p39"
        }
      ]
    },
    {
      "date": "2027-08-09",
      "city": "coimbra",
      "stops": [
        {
          "time": "09:30",
          "name": "Coimbra: università e biblioteca",
          "kind": "place",
          "address": "Paço das Escolas, Coimbra",
          "lat": 40.2075,
          "lng": -8.426,
          "transfer": {
            "mode": "car",
            "minutes": 50
          },
          "id": "p40"
        },
        {
          "time": "14:30",
          "name": "Aveiro: canali e ovos moles",
          "kind": "food",
          "address": "Aveiro",
          "lat": 40.6413,
          "lng": -8.6537,
          "transfer": {
            "mode": "car",
            "minutes": 20
          },
          "id": "p41"
        },
        {
          "time": "17:30",
          "name": "Costa Nova: le case a righe",
          "kind": "place",
          "address": "Costa Nova, Ílhavo",
          "lat": 40.6136,
          "lng": -8.7495,
          "id": "p42"
        },
        {
          "time": "22:00",
          "name": "Notte a Aveiro",
          "kind": "hotel",
          "address": "Aveiro",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p43"
        }
      ]
    },
    {
      "date": "2027-08-10",
      "city": "porto",
      "stops": [
        {
          "time": "10:00",
          "name": "Arrivo a Porto e riconsegna auto",
          "kind": "place",
          "address": "Porto",
          "note": "Luogo della riconsegna da aggiungere.",
          "transfer": {
            "mode": "walk",
            "minutes": 15
          },
          "id": "p44"
        },
        {
          "time": "11:30",
          "name": "Tram fino alla foce del Douro",
          "kind": "place",
          "address": "Capolinea Infante, Porto",
          "lat": 41.1408,
          "lng": -8.6152,
          "transfer": {
            "mode": "train",
            "minutes": 30,
            "label": "Tram 1 al ritorno, poi a piedi"
          },
          "id": "p45"
        },
        {
          "time": "14:30",
          "name": "Livraria Lello",
          "kind": "place",
          "address": "R. das Carmelitas 144, Porto",
          "lat": 41.1469,
          "lng": -8.6149,
          "transfer": {
            "mode": "walk",
            "minutes": 5
          },
          "id": "p46"
        },
        {
          "time": "15:30",
          "name": "Torre dos Clérigos",
          "kind": "place",
          "address": "R. de São Filipe de Nery, Porto",
          "lat": 41.1458,
          "lng": -8.6141,
          "transfer": {
            "mode": "walk",
            "minutes": 15
          },
          "id": "p47"
        },
        {
          "time": "18:00",
          "name": "Ribeira",
          "kind": "place",
          "address": "Cais da Ribeira, Porto",
          "lat": 41.1405,
          "lng": -8.6131,
          "id": "p48"
        },
        {
          "time": "22:00",
          "name": "Notte a Porto",
          "kind": "hotel",
          "address": "Porto",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p49"
        }
      ]
    },
    {
      "date": "2027-08-11",
      "city": "porto",
      "stops": [
        {
          "time": "10:30",
          "name": "Cantine di Vila Nova de Gaia con degustazione",
          "kind": "food",
          "address": "Cais de Gaia, Vila Nova de Gaia",
          "lat": 41.1374,
          "lng": -8.6145,
          "transfer": {
            "mode": "walk",
            "minutes": 5
          },
          "id": "p50"
        },
        {
          "time": "12:30",
          "name": "Barcos rabelos sul Douro",
          "kind": "place",
          "address": "Cais de Gaia, Vila Nova de Gaia",
          "lat": 41.1384,
          "lng": -8.6127,
          "transfer": {
            "mode": "car",
            "minutes": 25
          },
          "id": "p51"
        },
        {
          "time": "16:00",
          "name": "Foz do Douro o Matosinhos",
          "kind": "place",
          "address": "Foz do Douro, Porto",
          "lat": 41.15,
          "lng": -8.676,
          "note": "Da scegliere: Foz do Douro o Matosinhos.",
          "id": "p52"
        },
        {
          "time": "20:30",
          "name": "Cena di chiusura",
          "kind": "food",
          "address": "Porto",
          "id": "p53"
        },
        {
          "time": "22:00",
          "name": "Notte a Porto",
          "kind": "hotel",
          "address": "Porto",
          "note": "Alloggio da aggiungere: indirizzo e prenotazione.",
          "id": "p54"
        }
      ]
    }
  ]
};

export function defaultTrip() {
  return structuredClone(TRIP);
}
