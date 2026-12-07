# Exercice 3 — Introduction à Docker

**Durée :** 45 minutes · **Organisation :** en binômes · **Travail :** sans coder ni installer Docker

L’objectif est de :

- distinguer une image, un conteneur et une machine virtuelle ;
- expliquer le rôle d’un Dockerfile et les principales commandes Docker ;
- distinguer le port de l’hôte du port du conteneur ;
- identifier les données à conserver dans un volume ;
- lire une configuration Docker Compose et expliquer les échanges entre services.

## Contexte

L’équipe du Foodtruck veut exécuter ses API avec les mêmes versions de Node.js et des dépendances sur les postes de développement. Elle souhaite ensuite lancer les services Pizzas et Ingrédients ensemble.

Cet exercice prépare le laboratoire Docker. Les fichiers ci-dessous constituent un **exemple pédagogique indépendant du code des laboratoires**. Vous devez les analyser, sans les exécuter. La présentation et la fiche de théorie sont accessibles depuis le [README du cours](https://github.com/CPNV-KMI-I321/I321-Exercices/blob/main/README.md).

Pour tout l’exercice :

- Docker exécute des **conteneurs Linux**, avec un moteur local ;
- chaque API possède `package.json`, `package-lock.json` et un dossier `src/` contenant `index.js` ; ses dépendances nécessaires à l’exécution sont déclarées dans `dependencies` ;
- chaque API écoute en HTTP sur `0.0.0.0:3000` dans son conteneur ;
- l’API Pizzas lit `INGREDIENTS_URL` pour joindre l’API Ingrédients ;
- l’API Ingrédients lit `DATA_DIR` et enregistre ses données dans ce dossier ; elle sait démarrer avec un dossier vide ;
- aucun dossier du code source n’est partagé avec les conteneurs par un bind mount.

## 1. Identifier les composants — 10 minutes

### 1.1. Associer un terme à son rôle

Utilisez une fois chaque terme : **image**, **conteneur**, **Dockerfile**, **registre d’images**, **Docker Compose**.

| N° | Description | Terme |
| --- | --- | --- |
| 1 | Fichier contenant les instructions pour construire le paquet de l’API. | Dockerfile |
| 2 | Paquet construit contenant le code, Node.js et les dépendances de l’API. | Image |
| 3 | Instance créée à partir de ce paquet, que l’on peut démarrer et arrêter. | Conteneur |
| 4 | Service permettant de stocker et de distribuer ces paquets, comme Docker Hub. | Registre d’images |
| 5 | Outil permettant de décrire et de lancer plusieurs services depuis un fichier YAML. | Docker Compose |

### 1.2. Conteneur ou machine virtuelle ?

1. Quelle différence concernant le noyau du système d’exploitation explique qu’un conteneur soit généralement plus léger qu’une machine virtuelle ?
2. Pourquoi Docker Desktop peut-il utiliser une machine virtuelle Linux sur un poste Windows ou macOS ?
3. L’équipe place une API monolithique dans un conteneur puis lance trois copies de ce conteneur. A-t-elle créé des microservices ? Justifiez.

**Réponses :**

1. Un conteneur Linux partage le noyau Linux de son environnement d’exécution avec les autres conteneurs. Une machine virtuelle possède son propre noyau et son système invité, ce qui demande généralement davantage de ressources.
2. Les conteneurs Linux ont besoin d’un noyau Linux. Docker Desktop peut fournir ce noyau dans une machine virtuelle, notamment via WSL 2 sous Windows, puisque Windows et macOS utilisent des noyaux différents.
3. L’équipe a créé trois instances de la même API monolithique. Pour obtenir des microservices, il faudrait découper les responsabilités en services autonomes et déployables indépendamment.

## 2. Construire une image et lancer un conteneur — 10 minutes

Le dossier `pizzas/` contient ce `Dockerfile` :

```dockerfile
FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src/ ./src/
EXPOSE 3000
CMD ["node", "src/index.js"]
```

Depuis le dossier `pizzas/`, on exécute :

```sh
docker build -t foodtruck-pizzas:1.0 .
docker run -d --name pizzas -p 127.0.0.1:8080:3000 foodtruck-pizzas:1.0
```

1. À quoi servent `FROM`, `WORKDIR` et les deux instructions `COPY` ?
2. Quelle différence y a-t-il entre le moment où `RUN npm ci --omit=dev` s’exécute et celui où `CMD` est utilisé ?
3. Dans la commande `build`, identifiez le nom et le tag de l’image. Que représente le point final ?
4. Dans la commande `run`, identifiez le nom du conteneur, le rôle de `-d`, le port de l’hôte et celui du conteneur. Quelle URL faut-il ouvrir depuis le navigateur du poste ?
5. `EXPOSE 3000` suffirait-il à rendre l’API accessible depuis le navigateur si on retirait `-p` ?
6. Après une modification de `src/index.js` sur le poste, suffit-il de lancer `docker restart pizzas` pour utiliser ce nouveau code ? Quelles opérations sont nécessaires ?

**Réponses :**

1. `FROM node:24-alpine` choisit l’image de base avec Node.js 24 et Alpine Linux. `WORKDIR /app` définit le dossier de travail dans l’image. Le premier `COPY` copie les fichiers de dépendances dans `/app`, puis le second copie le code source dans `/app/src`.
2. `RUN npm ci --omit=dev` installe les dépendances d’exécution pendant la construction de l’image, en utilisant le fichier de verrouillage. `CMD` définit la commande par défaut exécutée au démarrage du conteneur, ici `node src/index.js`.
3. Le nom de l’image est `foodtruck-pizzas` et son tag est `1.0`. Le point désigne le dossier courant comme contexte de construction, qui fournit notamment le Dockerfile et les fichiers à copier.
4. Le conteneur s’appelle `pizzas`. `-d` le lance en arrière-plan. Le port `8080` de l’hôte, lié à `127.0.0.1`, est redirigé vers le port `3000` du conteneur. Depuis le poste, on ouvre `http://127.0.0.1:8080`.
5. `EXPOSE 3000` documente le port utilisé par l’application. La publication vers le poste doit être demandée avec `-p` pour l’accès prévu dans cet exercice.
6. Un redémarrage réutilise le conteneur existant et le code copié dans son image. Il faut reconstruire l’image puis recréer le conteneur avec cette image. Depuis `pizzas/`, les opérations seraient les suivantes.

```sh
docker build -t foodtruck-pizzas:1.0 .
docker stop pizzas
docker rm pizzas
docker run -d --name pizzas -p 127.0.0.1:8080:3000 foodtruck-pizzas:1.0
```

Ces commandes sont présentées pour expliquer la procédure. L’exercice demande uniquement de les analyser.

## 3. Relier les services et conserver les données — 15 minutes

On utilise maintenant ce fichier `compose.yaml`, placé à côté des dossiers `pizzas/` et `ingredients/`. Le dossier `ingredients/` possède un Dockerfile construit sur le même modèle que celui de la partie 2.

```yaml
services:
  pizzas:
    build: ./pizzas
    ports:
      - "127.0.0.1:8080:3000"
    environment:
      INGREDIENTS_URL: http://ingredients:3000
  ingredients:
    build: ./ingredients
    environment:
      DATA_DIR: /app/data
    volumes:
      - ingredients-data:/app/data

volumes:
  ingredients-data:
```

Pour cette partie, le conteneur `pizzas` de la partie 2 a été arrêté et supprimé. Le port 8080 est libre. Les commandes sont exécutées dans le dossier contenant `compose.yaml`, en conservant le même nom de projet Compose.

### 3.1. Comprendre les adresses

1. Combien de services sont déclarés ? Quel est le rôle de `build` ?
2. Complétez le tableau en utilisant les ports du fichier :

| Origine de la demande | Destination | Adresse à utiliser |
| --- | --- | --- |
| Navigateur du poste | API Pizzas | `http://127.0.0.1:8080` |
| Conteneur du service `pizzas` | API Ingrédients | `http://ingredients:3000` |

3. Pourquoi `http://localhost:3000` serait-il une mauvaise valeur pour `INGREDIENTS_URL` ?
4. Faut-il publier le port du service `ingredients` sur le poste pour que le service `pizzas` puisse le joindre ? Justifiez.
5. Dessinez le parcours d’une demande de consultation des pizzas qui nécessite les ingrédients. Indiquez le navigateur, les deux services, les ports et le réseau Compose. Un schéma Mermaid ou un bloc de texte suffit.

**Réponses et schéma**

1. Deux services sont déclarés, `pizzas` et `ingredients`. `build` indique le dossier utilisé comme contexte pour construire l’image de chaque service avec son Dockerfile.
2. Les adresses sont complétées dans le tableau ci-dessus.
3. Dans le conteneur Pizzas, `localhost` désigne ce même conteneur. Pour joindre Ingrédients, il faut utiliser son nom de service `ingredients`, résolu par le DNS du réseau Compose.
4. Les deux services partagent le réseau Compose et communiquent directement sur leurs ports internes. Pizzas peut donc joindre `ingredients:3000` sans publication du port Ingrédients sur l’hôte.
5. Le navigateur entre par le port publié `8080`, puis Pizzas consulte Ingrédients sur le réseau interne et renvoie la réponse au navigateur.

```mermaid
flowchart LR
    B["Navigateur du poste"]
    H["Hôte — 127.0.0.1:8080"]
    subgraph R["Réseau Compose — projet_default"]
        P["Service pizzas — port 3000"]
        I["Service ingredients — port 3000"]
    end
    B -->|"Requête HTTP pizzas"| H
    H -->|"Publication 8080 vers 3000"| P
    P -->|"HTTP vers ingredients:3000"| I
    I -->|"Réponse ingrédients"| P
    P -->|"Réponse pizzas"| H
    H -->|"Réponse HTTP"| B
```

Le nom réel du réseau dépend du nom du projet Compose. [Documentation Docker sur le réseau Compose](https://docs.docker.com/compose/how-tos/networking/)

### 3.2. Prévoir la durée de vie des données

Les ingrédients sont écrits dans `/app/data/ingredients.json`. On crée également un fichier temporaire `/tmp/diagnostic.txt` dans le conteneur Ingrédients. Ce dernier chemin n’est pas monté dans un volume.

Indiquez si chaque fichier est conservé. Justifiez en une phrase par ligne.

| Opération | `ingredients.json` conservé ? | `diagnostic.txt` conservé ? | Justification |
| --- | --- | --- | --- |
| Arrêter puis redémarrer le même conteneur Ingrédients. | Oui | Oui | Le volume et la couche modifiable du même conteneur sont conservés lors de son arrêt. |
| Exécuter `docker compose down`, puis `docker compose up -d`, sans reconstruire les images. | Oui | Non | Le volume nommé est réutilisé, tandis que la couche modifiable du conteneur supprimé est perdue. |
| Exécuter `docker compose down -v`, puis `docker compose up -d`, sans sauvegarde ni restauration. | Non | Non | Les conteneurs et le volume nommé sont supprimés, puis un volume neuf est créé au redémarrage. |

### 3.3. Vérifier le démarrage

Après `docker compose up -d --build`, une demande échoue. Le service Ingrédients a démarré, mais son initialisation n’est pas encore terminée.

1. Quelle commande permet de consulter les journaux des deux services ?
2. Le statut « en cours d’exécution » garantit-il qu’une API est prête à répondre ? Proposez un moyen de vérifier son fonctionnement.

**Réponses et schéma :**

1. `docker compose logs pizzas ingredients` affiche les journaux des deux services. On peut ajouter `-f` pour suivre les nouveaux messages.
2. Le statut « en cours d’exécution » indique que le processus du conteneur tourne. Il faut aussi vérifier que l’API répond correctement, par exemple avec une requête HTTP sur une route connue depuis le réseau Compose. Un `healthcheck` peut automatiser cette vérification. Avec un contrôle de disponibilité adapté, `depends_on` et la condition `service_healthy` peuvent faire attendre Pizzas au démarrage. Le client HTTP doit aussi gérer les erreurs et les délais lorsque le service devient indisponible après le démarrage.

Le schéma des échanges figure dans la réponse à la partie 3.1.

## 4. Vrai ou faux — 10 minutes

Indiquez **Vrai** ou **Faux**. Corrigez chaque proposition fausse.

| N° | Proposition | Vrai ou faux ? | Correction si faux |
| --- | --- | --- | --- |
| 1 | Une image peut servir à créer plusieurs conteneurs. | Vrai | — |
| 2 | Arrêter un conteneur supprime automatiquement sa couche de fichiers modifiable. | Faux | La couche modifiable persiste après un arrêt et disparaît lors de la suppression du conteneur. |
| 3 | Deux conteneurs peuvent écouter chacun sur le port 3000, tout en publiant des ports différents sur le même poste. | Vrai | — |
| 4 | Le tag `latest` désigne toujours la version la plus récente d’une image. | Faux | `latest` est un tag attribué par l’éditeur, sans garantie qu’il corresponde à l’image la plus récente. |
| 5 | Un volume remplace une sauvegarde des données. | Faux | Un volume assure la persistance au-delà du conteneur, mais une suppression ou une corruption nécessite une sauvegarde indépendante pour récupérer les données. |
| 6 | Docker Compose transforme automatiquement une application en système tolérant aux pannes et réparti sur plusieurs machines. | Faux | Dans ce contexte, Compose lance les services sur le moteur local. La tolérance aux pannes et le déploiement sur plusieurs machines demandent des mécanismes supplémentaires. |

## Livrable

Placez vos réponses dans `exercice/exercice-3.md` à la racine de votre dépôt, avec le schéma de la partie 3.

## Ressources

- [Docker — Conteneurs et images](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/)
- [Docker — Référence Dockerfile](https://docs.docker.com/reference/dockerfile/)
- [Docker — Publication des ports](https://docs.docker.com/engine/network/port-publishing/)
- [Docker — Réseau avec Compose](https://docs.docker.com/compose/how-tos/networking/)
- [Docker — Volumes](https://docs.docker.com/engine/storage/volumes/)
- [Docker — Ordre de démarrage avec Compose](https://docs.docker.com/compose/how-tos/startup-order/)
