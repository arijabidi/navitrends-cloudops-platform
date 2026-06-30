#!/bin/bash

echo "=== DIAGNOSTIC PRA ==="
echo ""

echo "📊 État des pods:"
kubectl get pods

echo ""
echo "📊 Services:"
kubectl get svc

echo ""
echo "📊 Bases de données disponibles:"
kubectl exec mariadb-5c877bb78d-vbzcm -- mysql -u root -p'tFIz&j6@8yw#GK91*new' -e "SHOW DATABASES;" 2>/dev/null

echo ""
echo "📊 Derniers logs application:"
POD=$(kubectl get pods -l app=smoft-web -o jsonpath='{.items[0].metadata.name}')
kubectl logs $POD --tail=10 2>/dev/null

echo ""
echo "✅ Diagnostic terminé"
