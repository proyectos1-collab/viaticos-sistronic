# Permiso para que GitHub suba las reglas de Firebase. Se pega UNA vez en Google Cloud Shell.
# No crea ninguna clave. Solo sirve para el repositorio viaticos-sistronic, desde la versión publicada (main).
# Se puede repetir sin problema. Para quitar el permiso:
#   gcloud iam service-accounts delete github-reglas@viaticos-sistronic-4507d.iam.gserviceaccount.com --project viaticos-sistronic-4507d
bash <<'FIN'
set -Eeuo pipefail
todo() {
trap 'echo; echo "NO QUEDÓ LISTO. Mándele a Claude una foto de esta pantalla."' ERR
P=viaticos-sistronic-4507d
N=401334117754
REPO=1472000357
CUENTA=github-reglas@$P.iam.gserviceaccount.com
PERMISOS=firebaserules.releases.get,firebaserules.releases.update,firebaserules.rulesets.create,firebaserules.rulesets.get
CONDICION="assertion.repository_id=='$REPO' && assertion.ref=='refs/heads/main' && assertion.workflow_ref=='proyectos1-collab/viaticos-sistronic/.github/workflows/reglas.yml@refs/heads/main'"
MAPA="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id"
export CLOUDSDK_CORE_PROJECT=$P CLOUDSDK_CORE_DISABLE_PROMPTS=1

echo "1 de 5: activando los servicios de permisos"
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com firebaserules.googleapis.com

echo "2 de 5: creando el permiso, solo para reglas"
if gcloud iam roles describe subirReglas --project=$P >/dev/null 2>&1
then gcloud iam roles update subirReglas --project=$P --permissions=$PERMISOS --quiet >/dev/null
else gcloud iam roles create subirReglas --project=$P --title="Subir reglas de Firestore" --permissions=$PERMISOS --stage=GA >/dev/null
fi

echo "3 de 5: creando la cuenta que usa GitHub, sin clave"
gcloud iam service-accounts describe $CUENTA >/dev/null 2>&1 || { gcloud iam service-accounts create github-reglas --display-name="GitHub sube reglas"; sleep 15; }
gcloud projects add-iam-policy-binding $P --member=serviceAccount:$CUENTA --role=projects/$P/roles/subirReglas --condition=None >/dev/null

echo "4 de 5: conectando con GitHub"
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || gcloud iam workload-identity-pools create github --location=global --display-name="GitHub"
if gcloud iam workload-identity-pools providers describe viaticos --location=global --workload-identity-pool=github >/dev/null 2>&1
then ACCION=update-oidc
else ACCION=create-oidc
fi
gcloud iam workload-identity-pools providers $ACCION viaticos --location=global --workload-identity-pool=github --issuer-uri=https://token.actions.githubusercontent.com --attribute-mapping="$MAPA" --attribute-condition="$CONDICION"

echo "5 de 5: limitándolo a este repositorio"
gcloud iam service-accounts add-iam-policy-binding $CUENTA --role=roles/iam.workloadIdentityUser --member="principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO" >/dev/null

echo
echo "LISTO. Dígale a Claude que ya quedó."
}
todo </dev/null
FIN
