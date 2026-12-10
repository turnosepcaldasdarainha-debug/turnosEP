/* Turnos EP — v8_16_31 */
/* ==================== EXPORTAÇÃO PDF (LISTAGEM DE ELEMENTOS E FOLHAS DE TROCAS) ==================== */

    /* ==================== PDF: LISTAGEM DE ELEMENTOS ==================== */
    function buildElementsListJsPDF() {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        showToast('Biblioteca PDF a carregar. Tente novamente dentro de instantes.');
        return null;
      }
      const list = getOrderedElementsForManagementAndPdf();
      if (list.length === 0) {
        showToast('Não existem elementos na listagem para exportar.');
        return null;
      }

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const sortMode = document.getElementById('elementsSortSelect')?.value || appState.elementsSortMode || 'scaleNum';
      const sortLabelMap = {
        scaleNum: 'Nr. Escala (Ordem Numérica)',
        alpha: 'Ordem Alfabética (Nome)',
        category: 'Categoria (Hierarquia + Nr. Escala)'
      };

      doc.setTextColor(0, 0, 0);
      doc.setDrawColor(0, 0, 0);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('Listagem de Elementos — Turnos EP', 14, 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(
        `Ordenação: ${sortLabelMap[sortMode] || sortMode}  |  Data: ${formatDatePT(formatDateISO(new Date()))}  |  Total: ${list.length}`,
        14,
        22
      );

      let y = 30;
      const drawTableHeader = (yPos) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.text('#', 14, yPos);
        doc.text('Nr. Escala', 23, yPos);
        doc.text('Nome', 44, yPos);
        doc.text('Nome Escala', 112, yPos);
        doc.text('Categoria', 146, yPos);
        doc.text('SRH', 180, yPos);
        doc.setLineWidth(0.35);
        doc.line(14, yPos + 2, 196, yPos + 2);
      };

      drawTableHeader(y);
      y += 7;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);

      list.forEach((el, idx) => {
        if (y > 278) {
          doc.addPage('a4', 'portrait');
          y = 18;
          drawTableHeader(y);
          y += 7;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
        }
        doc.text(String(idx + 1), 14, y);
        doc.text(String(el.scaleNum || '—'), 23, y);
        doc.text(String(el.name || '').slice(0, 38), 44, y);
        doc.text(String(el.scaleName || '—').slice(0, 18), 112, y);
        doc.text(String(el.category || '—').slice(0, 18), 146, y);
        doc.text(String(el.srh || '—').slice(0, 14), 180, y);
        doc.setLineWidth(0.1);
        doc.setDrawColor(210, 210, 210);
        doc.line(14, y + 1.8, 196, y + 1.8);
        doc.setDrawColor(0, 0, 0);
        y += 6;
      });

      const fileName = `listagem_elementos_${formatDateISO(new Date())}.pdf`;
      return { doc, fileName };
    }

    function renderElementsPdfHTMLPreview(list, sortLabel, datePT) {
      const escapeHtml = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const rowsHtml = list.map((el, idx) => `
        <tr style="border-bottom:1px solid #d1d5db;">
          <td style="padding:6px 8px;font-size:11px;">${idx + 1}</td>
          <td style="padding:6px 8px;font-size:11px;font-weight:700;">${escapeHtml(el.scaleNum || '—')}</td>
          <td style="padding:6px 8px;font-size:11px;">${escapeHtml(el.name || '')}</td>
          <td style="padding:6px 8px;font-size:11px;">${escapeHtml(el.scaleName || '—')}</td>
          <td style="padding:6px 8px;font-size:11px;">${escapeHtml(el.category || '—')}</td>
          <td style="padding:6px 8px;font-size:11px;">${escapeHtml(el.srh || '—')}</td>
        </tr>
      `).join('');

      return `
        <div style="padding:24px 28px;font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff;">
          <div style="font-size:18px;font-weight:700;margin-bottom:4px;">Listagem de Elementos — Turnos EP</div>
          <div style="font-size:11px;color:#334155;margin-bottom:16px;">
            Ordenação: <strong>${escapeHtml(sortLabel)}</strong> &nbsp;|&nbsp; Data: <strong>${escapeHtml(datePT)}</strong> &nbsp;|&nbsp; Total: <strong>${list.length}</strong>
          </div>
          <table style="width:100%;border-collapse:collapse;text-align:left;">
            <thead>
              <tr style="border-bottom:2px solid #000;background:#f8fafc;">
                <th style="padding:6px 8px;font-size:11px;font-weight:700;width:36px;">#</th>
                <th style="padding:6px 8px;font-size:11px;font-weight:700;width:85px;">Nr. Escala</th>
                <th style="padding:6px 8px;font-size:11px;font-weight:700;">Nome</th>
                <th style="padding:6px 8px;font-size:11px;font-weight:700;width:120px;">Nome Escala</th>
                <th style="padding:6px 8px;font-size:11px;font-weight:700;width:130px;">Categoria</th>
                <th style="padding:6px 8px;font-size:11px;font-weight:700;width:85px;">SRH</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      `;
    }

    function openElementsPdfPreviewModal() {
      const list = getOrderedElementsForManagementAndPdf();
      if (list.length === 0) {
        showToast('Não existem elementos na listagem para exportar.');
        return;
      }
      const sortMode = document.getElementById('elementsSortSelect')?.value || appState.elementsSortMode || 'scaleNum';
      const sortLabelMap = {
        scaleNum: 'Nr. Escala (Ordem Numérica)',
        alpha: 'Ordem Alfabética (Nome)',
        category: 'Categoria (Hierarquia + Nr. Escala)'
      };
      const sortLabel = sortLabelMap[sortMode] || sortMode;
      const datePT = formatDatePT(formatDateISO(new Date()));

      document.getElementById('elementsPdfModalSubtitle').textContent = `${sortLabel} • ${list.length} elemento(s)`;
      document.getElementById('elementsPdfSheetPreview').innerHTML = renderElementsPdfHTMLPreview(list, sortLabel, datePT);
      document.getElementById('elementsPdfModal').classList.remove('hidden');
    }

    function closeElementsPdfPreviewModal() {
      document.getElementById('elementsPdfModal').classList.add('hidden');
    }

    function downloadElementsListPdf() {
      const result = buildElementsListJsPDF();
      if (!result) return;
      result.doc.save(result.fileName);
      showToast(`PDF transferido: ${result.fileName}`);
    }

    async function shareElementsListPdf() {
      const result = buildElementsListJsPDF();
      if (!result) return;

      const pdfBlob = result.doc.output('blob');
      const pdfFile = new File([pdfBlob], result.fileName, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({
            title: 'Listagem de Elementos — Turnos EP',
            text: `Listagem de Elementos (${result.fileName})`,
            files: [pdfFile]
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      result.doc.save(result.fileName);
      showToast('PDF transferido! Utilize o menu de partilha do dispositivo (Gmail, WhatsApp, Files) para enviar o ficheiro guardado.');
    }

    function exportElementsListToPDF() {
      openElementsPdfPreviewModal();
    }

    /* ==================== GERAÇÃO DE FOLHAS DE TROCAS (FORMATO EXCEL VBA -> PDF) ==================== */

    let currentPdfSwapRuleId = null;
    let currentPdfElementSlotIdx = 0;

    function getElementScaleNameForSheet(el) {
      if (!el) return '';
      if (el.scaleName && String(el.scaleName).trim()) return String(el.scaleName).trim();
      const parts = String(el.name || '').trim().split(/\s+/).filter(Boolean);
      return parts.length > 0 ? parts[parts.length - 1] : '';
    }

    function mapShiftCodeToExcelCol(code) {
      const c = String(code || '').toUpperCase();
      if (c === 'T1' || c === '08-16') return '08-16';
      if (c === 'T2' || c === '08-19') return '08-19';
      if (c === 'T3' || c === '16-00') return '16-00';
      if (c === 'T0' || c === '00-08') return '00-08';
      return '';
    }

    function escapeSheetHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    function buildSwapSheetDataForRule(rule) {
      const startDate = rule.startDate;
      if (!startDate) {
        return { monthLabel: '', slots: [] };
      }
      const rawEndDate = rule.endDate;
      const endDate = (rawEndDate && rawEndDate >= startDate) ? rawEndDate : startDate;
      const totalDays = Math.max(0, diffDays(startDate, endDate));
      const startObj = parseDateISO(startDate);
      const monthLabel = MONTH_NAMES[startObj.getMonth()] || '';

      let slots = [];
      if (rule.category === 'certas') {
        slots = [
          { slotTitle: 'Elemento 1', element: getElementById(rule.elA), trocar: [], fazer: [] },
          { slotTitle: 'Elemento 2', element: getElementById(rule.elB), trocar: [], fazer: [] },
          { slotTitle: 'Elemento 3', element: getElementById(rule.elC), trocar: [], fazer: [] }
        ];
      } else {
        slots = [
          { slotTitle: 'Elemento 1', element: getElementById(rule.el1), trocar: [], fazer: [] },
          { slotTitle: 'Elemento 2', element: getElementById(rule.el2), trocar: [], fazer: [] }
        ];
      }

      const pushEntry = (slotIdx, side, dateISO, turnoStr, partnerEl) => {
        if (!slots[slotIdx]) return;
        slots[slotIdx][side].push({
          dateISO,
          datePT: formatDatePT(dateISO),
          turno: turnoStr,
          partnerScaleNum: partnerEl && partnerEl.scaleNum ? String(partnerEl.scaleNum).trim() : '',
          partnerScaleName: getElementScaleNameForSheet(partnerEl)
        });
      };

      for (let d = 0; d <= totalDays; d++) {
        const curISO = addDaysISO(startDate, d);

        if (rule.category === 'certas') {
          const elA = slots[0].element;
          const elB = slots[1].element;
          const elC = slots[2].element;
          const phase = mod(d, 6);

          if (rule.subType === '1_2') {
            if (phase === 0) {
              pushEntry(0, 'trocar', curISO, '16-00', elB);
              pushEntry(1, 'fazer', curISO, '16-00', elA);
            } else if (phase === 1) {
              pushEntry(1, 'trocar', curISO, '08-19', elA);
              pushEntry(0, 'fazer', curISO, '08-19', elB);
            } else if (phase === 2) {
              pushEntry(1, 'trocar', curISO, '16-00', elC);
              pushEntry(2, 'fazer', curISO, '16-00', elB);
            } else if (phase === 3) {
              pushEntry(2, 'trocar', curISO, '08-19', elB);
              pushEntry(1, 'fazer', curISO, '08-19', elC);
            } else if (phase === 4) {
              pushEntry(2, 'trocar', curISO, '16-00', elA);
              pushEntry(0, 'fazer', curISO, '16-00', elC);
            } else if (phase === 5) {
              pushEntry(0, 'trocar', curISO, '08-19', elC);
              pushEntry(2, 'fazer', curISO, '08-19', elA);
            }
          } else if (rule.subType === '2_4') {
            const elev = rule.elevador || '16-00';
            if (elev === '16-00') {
              const dPlus2 = addDaysISO(startDate, d + 2);
              const dPlus4 = addDaysISO(startDate, d + 4);
              if (phase === 0) {
                if (d === 0) {
                  // Na data inicial (d = 0), Elemento C tem T0 (00-08) e quem faz é o Elemento A
                  pushEntry(2, 'trocar', curISO, '00-08', elA);
                }
                pushEntry(0, 'trocar', curISO, '16-00', elB);
                pushEntry(0, 'fazer', dPlus2, '16-00', elB);
                pushEntry(0, 'trocar', dPlus2, '00-08', elB);
                pushEntry(0, 'fazer', dPlus4, '00-08', elB);
              } else if (phase === 2) {
                pushEntry(1, 'trocar', curISO, '16-00', elC);
                pushEntry(1, 'fazer', dPlus2, '16-00', elC);
                pushEntry(1, 'trocar', dPlus2, '00-08', elC);
                pushEntry(1, 'fazer', dPlus4, '00-08', elC);
              } else if (phase === 4) {
                pushEntry(2, 'trocar', curISO, '16-00', elA);
                pushEntry(2, 'fazer', dPlus2, '16-00', elA);
                pushEntry(2, 'trocar', dPlus2, '00-08', elA);
                pushEntry(2, 'fazer', dPlus4, '00-08', elA);
              }
            } else if (elev === '00-08') {
              const dPlus2 = addDaysISO(startDate, d + 2);
              if (phase === 0) {
                pushEntry(0, 'trocar', curISO, '16-00', elA);
                pushEntry(0, 'fazer', dPlus2, '16-00', elA);
                pushEntry(2, 'trocar', curISO, '00-08', elC);
                pushEntry(2, 'fazer', dPlus2, '00-08', elC);
              } else if (phase === 2) {
                pushEntry(0, 'trocar', curISO, '00-08', elA);
                pushEntry(0, 'fazer', dPlus2, '00-08', elA);
                pushEntry(1, 'trocar', curISO, '16-00', elB);
                pushEntry(1, 'fazer', dPlus2, '16-00', elB);
              } else if (phase === 4) {
                pushEntry(1, 'trocar', curISO, '00-08', elB);
                pushEntry(1, 'fazer', dPlus2, '00-08', elB);
                pushEntry(2, 'trocar', curISO, '16-00', elC);
                pushEntry(2, 'fazer', dPlus2, '16-00', elC);
              }
            } else if (elev === '08-16') {
              if (phase === 0) {
                pushEntry(0, 'trocar', curISO, '08-16', elB);
                pushEntry(1, 'fazer', curISO, '08-16', elA);
              } else if (phase === 1) {
                pushEntry(0, 'trocar', curISO, '08-19', elB);
                pushEntry(1, 'fazer', curISO, '08-19', elA);
              } else if (phase === 2) {
                pushEntry(2, 'trocar', curISO, '08-16', elA);
                pushEntry(0, 'fazer', curISO, '08-16', elC);
              } else if (phase === 3) {
                pushEntry(2, 'trocar', curISO, '08-19', elA);
                pushEntry(0, 'fazer', curISO, '08-19', elC);
              } else if (phase === 4) {
                pushEntry(1, 'trocar', curISO, '08-16', elC);
                pushEntry(2, 'fazer', curISO, '08-16', elB);
              } else if (phase === 5) {
                pushEntry(1, 'trocar', curISO, '08-19', elC);
                pushEntry(2, 'fazer', curISO, '08-19', elB);
              }
            } else if (elev === '08-19') {
              if (phase === 0) {
                pushEntry(0, 'trocar', curISO, '08-19', elB);
                pushEntry(1, 'fazer', curISO, '08-19', elA);
              } else if (phase === 1) {
                pushEntry(2, 'trocar', curISO, '08-16', elA);
                pushEntry(0, 'fazer', curISO, '08-16', elC);
              } else if (phase === 2) {
                pushEntry(2, 'trocar', curISO, '08-19', elA);
                pushEntry(0, 'fazer', curISO, '08-19', elC);
              } else if (phase === 3) {
                pushEntry(1, 'trocar', curISO, '08-16', elC);
                pushEntry(2, 'fazer', curISO, '08-16', elB);
              } else if (phase === 4) {
                pushEntry(1, 'trocar', curISO, '08-19', elC);
                pushEntry(2, 'fazer', curISO, '08-19', elB);
              } else if (phase === 5) {
                pushEntry(0, 'trocar', curISO, '08-16', elB);
                pushEntry(1, 'fazer', curISO, '08-16', elA);
              }
            }
          }
        } else if (rule.category === 'normal') {
          const el1Obj = slots[0].element;
          const el2Obj = slots[1].element;
          const turnoEl1 = rule.shiftCode1 || rule.shiftCode;
          const rawShift2 = String(rule.shiftCode2 || rule.shiftCode || '');
          const [turnoEl2Clean, shift2Source] = rawShift2.includes('|')
            ? rawShift2.split('|')
            : [rawShift2, (rule.startDate === rule.endDate ? 'TROCA' : 'DESTROCA')];

          const codes1List = parseShiftCodesList(turnoEl1);
          const codes2List = parseShiftCodesList(turnoEl2Clean);
          if (shift2Source === 'TROCA' || rule.startDate === rule.endDate) {
            if (curISO === rule.startDate) {
              codes2List.forEach((c2) => {
                const turnoCol2 = mapShiftCodeToExcelCol(c2);
                if (turnoCol2) {
                  pushEntry(1, 'trocar', curISO, turnoCol2, el1Obj);
                  pushEntry(0, 'fazer', curISO, turnoCol2, el2Obj);
                }
              });
            }
          } else {
            if (curISO === rule.startDate) {
              codes1List.forEach((c1) => {
                const turnoCol1 = mapShiftCodeToExcelCol(c1);
                if (turnoCol1) {
                  pushEntry(0, 'trocar', curISO, turnoCol1, el2Obj);
                  pushEntry(1, 'fazer', curISO, turnoCol1, el1Obj);
                }
              });
            }
            if (curISO === rule.endDate) {
              codes2List.forEach((c2) => {
                const turnoCol2 = mapShiftCodeToExcelCol(c2);
                if (turnoCol2) {
                  pushEntry(1, 'trocar', curISO, turnoCol2, el1Obj);
                  pushEntry(0, 'fazer', curISO, turnoCol2, el2Obj);
                }
              });
            }
          }
        }
      }

      return { monthLabel, slots };
    }

    function splitDigits(val, boxesCount) {
      const clean = String(val || '').trim();
      const arr = new Array(boxesCount).fill('');
      if (!clean) return arr;
      const startPos = Math.max(0, boxesCount - clean.length);
      for (let i = 0; i < Math.min(clean.length, boxesCount); i++) {
        arr[startPos + i] = clean[clean.length - Math.min(clean.length, boxesCount) + i];
      }
      return arr;
    }

    function renderSwapSheetHTMLPreview(monthLabel, slotData) {
      const el = slotData.element || {};
      const scaleDigits = splitDigits(el.scaleNum, 4);
      const srhDigits = splitDigits(el.srh, 6);
      const nomeEscala = escapeSheetHtml(getElementScaleNameForSheet(el));
      const categoria = escapeSheetHtml(String(el.category || '').toUpperCase());
      const nomeCompleto = escapeSheetHtml(String(el.name || '').toUpperCase());

      const rowsCount = Math.max(20, slotData.trocar.length, slotData.fazer.length);
      let tableRowsHtml = '';

      for (let r = 0; r < rowsCount; r++) {
        const tr = slotData.trocar[r] || null;
        const fz = slotData.fazer[r] || null;
        const trDigits = splitDigits(tr ? tr.partnerScaleNum : '', 4);
        const fzDigits = splitDigits(fz ? fz.partnerScaleNum : '', 4);

        tableRowsHtml += `
          <tr style="height:20px;">
            <td style="border-left:1.5px solid #000;border-right:1px solid #000;border-bottom:1px solid #000;text-align:center;font-weight:600;font-size:10px;">${tr ? tr.datePT : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${tr && tr.turno === '08-16' ? 'X' : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${tr && tr.turno === '08-19' ? 'X' : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${tr && tr.turno === '16-00' ? 'X' : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${tr && tr.turno === '00-08' ? 'X' : ''}</td>
            <td style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${trDigits[0]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${trDigits[1]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${trDigits[2]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${trDigits[3]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;padding:0 3px;">${tr ? escapeSheetHtml(tr.partnerScaleName) : ''}</td>
            <td style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
            <td style="border-left:1.5px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>

            <td style="width:10px;border:none;"></td>

            <td style="border-left:1.5px solid #000;border-right:1px solid #000;border-bottom:1px solid #000;text-align:center;font-weight:600;font-size:10px;">${fz ? fz.datePT : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${fz && fz.turno === '08-16' ? 'X' : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${fz && fz.turno === '08-19' ? 'X' : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${fz && fz.turno === '16-00' ? 'X' : ''}</td>
            <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:11px;">${fz && fz.turno === '00-08' ? 'X' : ''}</td>
            <td style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${fzDigits[0]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${fzDigits[1]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${fzDigits[2]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;">${fzDigits[3]}</td>
            <td style="border:1px solid #000;text-align:center;font-size:10px;font-weight:600;padding:0 3px;">${fz ? escapeSheetHtml(fz.partnerScaleName) : ''}</td>
            <td style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
            <td style="border-left:1.5px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
          </tr>
        `;
      }

      return `
        <div style="padding:16px 20px;font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff;">
          <div style="text-align:center;font-size:16px;font-weight:700;line-height:1.2;">Registo de Trocas de Serviço</div>
          <div style="text-align:center;font-size:9px;font-weight:700;margin-bottom:8px;">anexo circular 1-GDG-2026</div>

          <div style="display:flex;justify-content:center;align-items:center;gap:8px;margin-bottom:10px;">
            <span style="font-size:14px;">Mês</span>
            <span style="font-size:14px;font-weight:700;border-bottom:1px solid #000;min-width:110px;text-align:center;padding:0 8px;">${monthLabel}</span>
          </div>

          <table style="width:100%;border-collapse:collapse;margin-bottom:6px;font-size:11px;">
            <tr>
              <td style="width:65px;text-align:center;">N.º escala</td>
              <td style="width:20px;height:22px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${scaleDigits[0]}</td>
              <td style="width:20px;height:22px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${scaleDigits[1]}</td>
              <td style="width:20px;height:22px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${scaleDigits[2]}</td>
              <td style="width:20px;height:22px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${scaleDigits[3]}</td>
              <td style="width:85px;text-align:center;">Nome escala</td>
              <td style="width:140px;border:1px solid #000;text-align:center;font-weight:700;font-size:13px;">${nomeEscala}</td>
              <td style="width:55px;text-align:center;">SRH</td>
              <td style="width:20px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${srhDigits[0]}</td>
              <td style="width:20px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${srhDigits[1]}</td>
              <td style="width:20px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${srhDigits[2]}</td>
              <td style="width:20px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${srhDigits[3]}</td>
              <td style="width:20px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${srhDigits[4]}</td>
              <td style="width:20px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${srhDigits[5]}</td>
              <td></td>
            </tr>
          </table>

          <table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:11px;">
            <tr>
              <td style="width:65px;text-align:center;">Categoria</td>
              <td style="width:245px;height:24px;border:1px solid #000;text-align:center;font-weight:700;font-size:12px;">${categoria}</td>
              <td style="width:55px;text-align:center;">Nome</td>
              <td style="border:1px solid #000;text-align:center;font-weight:700;font-size:13px;">${nomeCompleto}</td>
            </tr>
          </table>

          <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:9px;">
            <colgroup>
              <col style="width:62px;" />
              <col style="width:20px;" /><col style="width:20px;" /><col style="width:20px;" /><col style="width:20px;" />
              <col style="width:54px;" />
              <col style="width:15px;" /><col style="width:15px;" /><col style="width:15px;" /><col style="width:15px;" />
              <col style="width:64px;" />
              <col style="width:54px;" />
              <col style="width:32px;" />
              <col style="width:10px;" />
              <col style="width:62px;" />
              <col style="width:20px;" /><col style="width:20px;" /><col style="width:20px;" /><col style="width:20px;" />
              <col style="width:54px;" />
              <col style="width:15px;" /><col style="width:15px;" /><col style="width:15px;" /><col style="width:15px;" />
              <col style="width:64px;" />
              <col style="width:54px;" />
              <col style="width:32px;" />
            </colgroup>
            <thead>
              <tr>
                <th colspan="12" style="border:1.5px solid #000;padding:3px;font-size:10px;font-weight:700;">Serviços a trocar</th>
                <th rowspan="3" style="border:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-size:9px;font-weight:700;">Chefia</th>
                <th style="border:none;"></th>
                <th colspan="12" style="border:1.5px solid #000;padding:3px;font-size:10px;font-weight:700;">Serviços a fazer</th>
                <th rowspan="3" style="border:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-size:9px;font-weight:700;">Chefia</th>
              </tr>
              <tr>
                <th colspan="6" style="border:1.5px solid #000;padding:2px;font-size:10px;font-weight:700;">Serviço/Turno</th>
                <th colspan="6" style="border:1.5px solid #000;padding:2px;font-size:10px;font-weight:700;">Quem faz</th>
                <th style="border:none;"></th>
                <th colspan="6" style="border:1.5px solid #000;padding:2px;font-size:10px;font-weight:700;">Serviço/Turno</th>
                <th colspan="6" style="border:1.5px solid #000;padding:2px;font-size:10px;font-weight:700;">A quem pertence</th>
              </tr>
              <tr style="height:36px;">
                <th style="border-left:1.5px solid #000;border-right:1px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Data serviço</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">08-16</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">08-19</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">16-00</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">00-08</th>
                <th style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Assinatura</th>
                <th colspan="4" style="border:1px solid #000;border-bottom:1.5px solid #000;font-weight:700;">N.º escala</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Nome</th>
                <th style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Assinatura</th>
                <th style="border:none;"></th>
                <th style="border-left:1.5px solid #000;border-right:1px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Data serviço</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">08-16</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">08-19</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">16-00</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;">00-08</th>
                <th style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Assinatura</th>
                <th colspan="4" style="border:1px solid #000;border-bottom:1.5px solid #000;font-weight:700;">N.º escala</th>
                <th style="border:1px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Nome</th>
                <th style="border-left:1px solid #000;border-right:1.5px solid #000;border-bottom:1.5px solid #000;font-weight:700;">Assinatura</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
          </table>

          <table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:9px;">
            <tr>
              <td style="width:49%;border:1.5px solid #000;border-bottom:1px solid #000;text-align:center;padding:2px;font-weight:700;">Parecer/decisão da Chefia da Corporação</td>
              <td style="width:2%;border:none;"></td>
              <td style="width:49%;border:1.5px solid #000;border-bottom:1px solid #000;text-align:center;padding:2px;font-weight:700;">Decisão do Dirigente (se aplicável)</td>
            </tr>
            <tr style="height:56px;">
              <td style="border-left:1.5px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
              <td style="border:none;"></td>
              <td style="border-left:1.5px solid #000;border-right:1.5px solid #000;border-bottom:1px solid #000;"></td>
            </tr>
          </table>
          <div style="font-size:9px;margin-top:4px;text-align:left;">
            Quando o serviço a trocar resulta de uma troca anterior, deve ser assinalado com a letra “T” no turno a trocar.
          </div>
        </div>
      `;
    }

    function drawSingleSwapPageOnJsPDF(doc, monthLabel, slotData) {
      const pageW = 297;
      const marginL = 10;
      const el = slotData.element || {};
      const scaleDigits = splitDigits(el.scaleNum, 4);
      const srhDigits = splitDigits(el.srh, 6);
      const nomeEscala = getElementScaleNameForSheet(el);
      const categoria = String(el.category || '').toUpperCase();
      const nomeCompleto = String(el.name || '').toUpperCase();

      doc.setTextColor(0, 0, 0);
      doc.setDrawColor(0, 0, 0);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('Registo de Trocas de Serviço', pageW / 2, 10, { align: 'center' });
      doc.setFontSize(7.5);
      doc.text('anexo circular 1-GDG-2026', pageW / 2, 13.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.text('Mês', 132, 19, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(monthLabel, 152, 19, { align: 'center' });
      doc.setLineWidth(0.25);
      doc.line(135, 20, 170, 20);

      const yRow5 = 23;
      const hRow5 = 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('N.º escala', marginL + 9, yRow5 + 4.2, { align: 'center' });

      let curX = marginL + 20;
      for (let i = 0; i < 4; i++) {
        doc.rect(curX, yRow5, 6.5, hRow5);
        if (scaleDigits[i]) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text(scaleDigits[i], curX + 3.25, yRow5 + 4.3, { align: 'center' });
        }
        curX += 6.5;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Nome escala', curX + 13, yRow5 + 4.2, { align: 'center' });
      curX += 26;
      doc.rect(curX, yRow5, 42, hRow5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(nomeEscala, curX + 21, yRow5 + 4.4, { align: 'center' });
      curX += 42;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('SRH', curX + 12, yRow5 + 4.2, { align: 'center' });
      curX += 22;
      for (let i = 0; i < 6; i++) {
        doc.rect(curX, yRow5, 6.5, hRow5);
        if (srhDigits[i]) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text(srhDigits[i], curX + 3.25, yRow5 + 4.3, { align: 'center' });
        }
        curX += 6.5;
      }

      const yRow7 = 31;
      const hRow7 = 6.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Categoria', marginL + 9, yRow7 + 4.5, { align: 'center' });
      doc.rect(marginL + 20, yRow7, 74, hRow7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(categoria, marginL + 57, yRow7 + 4.6, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text('Nome', marginL + 104, yRow7 + 4.5, { align: 'center' });
      doc.rect(marginL + 114, yRow7, 163, hRow7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(nomeCompleto, marginL + 195.5, yRow7 + 4.6, { align: 'center' });

      const colWidths = [20, 6.5, 6.5, 6.5, 6.5, 17, 4.5, 4.5, 4.5, 4.5, 22, 17, 10];
      const blockW = colWidths.reduce((a, b) => a + b, 0);
      const gapW = 18;
      const leftBlockX = marginL;
      const rightBlockX = marginL + blockW + gapW;

      const yH1 = 40.5;
      const hH1 = 5;
      const yH2 = yH1 + hH1;
      const hH2 = 5;
      const yH3 = yH2 + hH2;
      const hH3 = 9.5;

      const drawBlockHeaders = (startX, mainTitle, subRightTitle) => {
        const wMain = blockW - colWidths[12];
        const wChefia = colWidths[12];
        const wLeftSub = colWidths.slice(0, 6).reduce((a, b) => a + b, 0);
        const wRightSub = colWidths.slice(6, 12).reduce((a, b) => a + b, 0);

        doc.setLineWidth(0.45);
        doc.rect(startX, yH1, wMain, hH1);
        doc.rect(startX + wMain, yH1, wChefia, hH1 + hH2 + hH3);
        doc.rect(startX, yH2, wLeftSub, hH2);
        doc.rect(startX + wLeftSub, yH2, wRightSub, hH2);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text(mainTitle, startX + wMain / 2, yH1 + 3.5, { align: 'center' });
        doc.text('Serviço/Turno', startX + wLeftSub / 2, yH2 + 3.5, { align: 'center' });
        doc.text(subRightTitle, startX + wLeftSub + wRightSub / 2, yH2 + 3.5, { align: 'center' });

        doc.setFontSize(8.5);
        doc.text('Chefia', startX + wMain + wChefia / 2 + 1, yH1 + (hH1 + hH2 + hH3) / 2 + 4, { angle: 90 });

        doc.setLineWidth(0.25);
        let cx = startX;
        const headersL3 = [
          { label: 'Data serviço', span: 1, rot: false },
          { label: '08-16', span: 1, rot: true },
          { label: '08-19', span: 1, rot: true },
          { label: '16-00', span: 1, rot: true },
          { label: '00-08', span: 1, rot: true },
          { label: 'Assinatura', span: 1, rot: false },
          { label: 'N.º escala', span: 4, rot: false },
          { label: 'Nome', span: 1, rot: false },
          { label: 'Assinatura', span: 1, rot: false }
        ];

        let colIdx = 0;
        headersL3.forEach((hObj) => {
          let wSpan = 0;
          for (let k = 0; k < hObj.span; k++) wSpan += colWidths[colIdx + k];
          doc.rect(cx, yH3, wSpan, hH3);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          if (hObj.rot) {
            doc.text(hObj.label, cx + wSpan / 2 + 1, yH3 + hH3 - 1.2, { angle: 90 });
          } else {
            doc.text(hObj.label, cx + wSpan / 2, yH3 + hH3 / 2 + 1, { align: 'center' });
          }
          cx += wSpan;
          colIdx += hObj.span;
        });

        doc.setLineWidth(0.45);
        doc.line(startX, yH3 + hH3, startX + blockW, yH3 + hH3);
      };

      drawBlockHeaders(leftBlockX, 'Serviços a trocar', 'Quem faz');
      drawBlockHeaders(rightBlockX, 'Serviços a fazer', 'A quem pertence');

      // Ajusta automaticamente a altura das linhas para caber numa única página A4 horizontal (210 mm)
      const dataRows = Math.max(20, slotData.trocar.length, slotData.fazer.length);
      const yDataStart = yH3 + hH3; // 60 mm
      const maxTableHeight = 117; // 60 + 117 + 3 (folga) + 24.5 (rodapé) = 204.5 mm (< 210 mm)
      const rowH = Math.min(5.2, maxTableHeight / dataRows);
      const textYOffset = rowH * 0.72;
      const fontScale = rowH < 4.5 ? Math.max(0.7, rowH / 4.8) : 1;

      const drawDataRow = (startX, yPos, entry, isLast) => {
        const digits = splitDigits(entry ? entry.partnerScaleNum : '', 4);
        let cx = startX;
        doc.setLineWidth(0.2);

        for (let c = 0; c < colWidths.length; c++) {
          const w = colWidths[c];
          doc.rect(cx, yPos, w, rowH);

          doc.setFont('helvetica', 'bold');
          if (c === 0 && entry) {
            doc.setFontSize(8 * fontScale);
            doc.text(entry.datePT, cx + w / 2, yPos + textYOffset, { align: 'center' });
          } else if (c === 1 && entry && entry.turno === '08-16') {
            doc.setFontSize(9.2 * fontScale);
            doc.text('X', cx + w / 2, yPos + textYOffset, { align: 'center' });
          } else if (c === 2 && entry && entry.turno === '08-19') {
            doc.setFontSize(9.2 * fontScale);
            doc.text('X', cx + w / 2, yPos + textYOffset, { align: 'center' });
          } else if (c === 3 && entry && entry.turno === '16-00') {
            doc.setFontSize(9.2 * fontScale);
            doc.text('X', cx + w / 2, yPos + textYOffset, { align: 'center' });
          } else if (c === 4 && entry && entry.turno === '00-08') {
            doc.setFontSize(9.2 * fontScale);
            doc.text('X', cx + w / 2, yPos + textYOffset, { align: 'center' });
          } else if (c >= 6 && c <= 9 && digits[c - 6]) {
            doc.setFontSize(8.2 * fontScale);
            doc.text(digits[c - 6], cx + w / 2, yPos + textYOffset, { align: 'center' });
          } else if (c === 10 && entry && entry.partnerScaleName) {
            doc.setFontSize(7.8 * fontScale);
            doc.text(entry.partnerScaleName, cx + w / 2, yPos + textYOffset, { align: 'center' });
          }

          cx += w;
        }

        doc.setLineWidth(0.45);
        const wLeftSub = colWidths.slice(0, 6).reduce((a, b) => a + b, 0);
        const wMain = blockW - colWidths[12];
        doc.line(startX, yPos, startX, yPos + rowH);
        doc.line(startX + wLeftSub, yPos, startX + wLeftSub, yPos + rowH);
        doc.line(startX + wMain, yPos, startX + wMain, yPos + rowH);
        doc.line(startX + blockW, yPos, startX + blockW, yPos + rowH);
        if (isLast) {
          doc.line(startX, yPos + rowH, startX + blockW, yPos + rowH);
        }
      };

      for (let r = 0; r < dataRows; r++) {
        const yPos = yDataStart + r * rowH;
        const isLast = r === dataRows - 1;
        drawDataRow(leftBlockX, yPos, slotData.trocar[r] || null, isLast);
        drawDataRow(rightBlockX, yPos, slotData.fazer[r] || null, isLast);
      }

      const yFooter = yDataStart + dataRows * rowH + 3;
      const boxW = 135;
      const rightBoxX = marginL + 277 - boxW;

      doc.setLineWidth(0.45);
      doc.rect(marginL, yFooter, boxW, 5);
      doc.rect(rightBoxX, yFooter, boxW, 5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Parecer/decisão da Chefia da Corporação', marginL + boxW / 2, yFooter + 3.5, { align: 'center' });
      doc.text('Decisão do Dirigente (se aplicável)', rightBoxX + boxW / 2, yFooter + 3.5, { align: 'center' });

      doc.rect(marginL, yFooter + 5, boxW, 16);
      doc.rect(rightBoxX, yFooter + 5, boxW, 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.text(
        'Quando o serviço a trocar resulta de uma troca anterior, deve ser assinalado com a letra “T” no turno a trocar.',
        marginL,
        yFooter + 24.5
      );
    }

    /* ==================== FOLHA DE TROCAS NORMAIS (ANEXO À CIRCULAR Nº 01/GDG/2016 — A4 VERTICAL) ==================== */

    const NORMAL_SWAP_LOGO_LEFT_B64 = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABDAK4DASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD37t0qpe39tYQGW5kCL2yeSfQDvU8sqRQtI5wqKWJ9AK8c1jW9R8S61PbaZt3RD55n+5br2Hux/nXPiK3s43M5Tasoq7Z6XB4m017KW9mlW2hRzGGnIXdgA/1rHu/ib4ctmIjlmuD/ANMYyR+ZwP1rzV9PjutHt4H1CSWX7XKUmkCncSqDGAxOOO2T7ViX1jPp1yYLhdsgGQwOQwPQg9xXGsc2uVbn02V5RRxEE6smpPoe1+G/HFn4l1Kayt7eeNo4/MDSAYIyB2PvXXYrxr4Tr/xUl0R/z7/+zCvZq76M3OF2ebmmFhhcS6UNtAoryjX4dNtfiLcW2qeItUsLKexW6XF/Ii+cZCMKPTA6VHfDW5fhHd3+o32pRXtnK0lpMZXhleLcApkAwTkE9fatTzz1uivMvCEWmaprF7Dpmt63cQDTvLuFu5pfvSH7yEkEEbDzjvwa5WG8Nl4cub+28VakPEUF5JBaWDXpl84CTCoYjnOR3oA9uvbqKwspruYsIokLuVUscD2HJqHS746np8V2bSe28zJEdwm11GeMjtnrXG6Fbzt8TdXE91efubWGcQG5kMSySA7/AJc4x6DtTtPsBN8TdfsnvL77OLJJFj+1yYRpdwcqM8e3p2oA7+ivARqNpaaRqe7xFr6a5DeywWQF1J5eA2E3k/Lt9cmu08S2LT614NF5POZr2TyL0wXEiJJiLdwFIHXuKAPSqK4X4mxvH4ftbmC6u7eZLuGENBcNHuV3CsDg88etQ6gLzVfF0PhGx1K8sNOsLJbi6likPny5O1E8w5PuT1oA9Aorn/D3h+fQLi/U6nd3dlMYzbpdTNI0OAd3J9TXEadrWor4osvFE93cNourX8unxwsx8tI+kL46DLIef9qgD1eiiigAooooA5L4jao+k+Cr2WI4lk2wofTcef0zXjei3SWmkRR+dqMC3S3DzS25UxttI6jOdw4xjHWvTfjIceC4z/09x/yavH9E1We03WXn3ccUkgYfZjlw3+6eGB6FT19q4cXFvZHNGuqWKi5bKx6rqCWyaJdFrGCGGO2WTfFJHugB34mX5c7mwO/YVwmrxRx2rkWl3Gwuc+Zc4/eZQElec44B/GtrURf6XawXF9qN7bvcPIUjlVjxjkiIr8v3jwxwPeuXurya6W3t1kuJYYRshFw/myHJ7nuSe3boK4q0lVa5Y2tufc5TRnFqpzXi23d/kdx8JIy2tahJt+5Cq5+pP+Fev1xPw68Ovo2iPPdR7Lq6YOyHqij7oPv1P4121etRi4wSZ4Ga1418XKcdtvuPO9a8K6n4h8X3j32mxrpdxYfYluBcKZEKuXWYLjrnbxTdS03xlq3gCfQr2wt5tQcCD7ULoBXQHPmEbevAGPfNW9Q13xgPGNxoenQaI4S3+2RGcygmLdtAJB+9n8Kij+IV3daLaLbaSp126vXsVs2k/drJH/rGLf3QK1POL2knxYdUe4vtFsraGOxKBI7lXeeUEbVL7cgfe9uah8BeHrzSYboaro1pDdGeSaK5R1kYq7FtucZGKbN4g8TeGtRsB4iXTbnTb24FubmzjdDA7fd3Bicj3pLrXPGEni+/0TT4dFYQQrdRtN5ozGzFQrYP3uPpQBNqOna7pPjSbxBpOnxanDeWyW89uZxDIhU8EFuCOak0LTdaj1PWvEeoWcMeoXkSJb2Mc2Qqxg4DSYxlifwqpYeKfEXiHSdMudF0yziuJZpobw3bM0UJj9GXnBPSq/h7xR4x1mGyvfsGltYzXMltKYBJvh2bxvOTjblR+dAGbZaD42TQ9T0M6XpcUGpTzSyTy3O/yRKecKF5x2rU1nQNet5/DEWkafDd2+hgMJJ7kRmY7NmMbTj1zWp4Q1zXPEGnajPdiwSSGeS1hEKPjehIJbcemcdKz9L8dXkPhnV9a1yK1IsrprSKGzR1aV1bbj5ifvEjH40AVNbsPGuu6C9td6ZaGd9QS5SNblQIIk2Mq52/MSwbmtHVNE15ddtfFOjQWq6hJaC3vdPuJPlcdQBIF6qe/tSSXXxDW1W/+y6PgshOnKsjSBSwB/eZAyAc/hVu91zWofiBZaJCmn/YbiA3O51k80KrAOOuM+nFAEV+/jO98MalAmk2FveTp5Nukd4X8sMCGdiVA44wBXO3/wANFPg+JNP066TWAqhY21NjHEw/j5+U9OgH8VdRea7rUHxBstEjTTzY3MDXO5kfzQq4DDrjOTxxWIPFHjRptdijh8PltIYLIHaVfNJXcoUk4yeF5xzQB3OjyX8mlQNqlusF7txJGrhxuHcH361oVxGo+I9cn8QWnh7S1sbW/Nkt3cS3mWC5ONqqp5Oc962LLVL+y8ItqfiGKO3u4I3kuFi4X5ScY5PUAfnQBv0Vx3gjxVf68Ly21e0hs9QtxHJ5UWcGKRdyHk9eua7GgDzv4vK03hK3giRmmlvolVR1JIbArltP0qPwzZpjULHTLl1/fanc/NIexW3j67B03d+3FemeLLeWbRWuLODz7yzJuLePGd0oRgvHfBOce1fNV3JczXUst40jXBP7wy535981nNanJUrKhPn5U5dL7I9u0r4e6LrFpHqc2q32ppON6yu23cPxG79a6rSfCei6M4ksrCKOX/now3N/30ear+ACf+EE0f8A69krpc80RpxWqR6P17EVaaUpOz6dPuFAxRRRWhieW6s1jrPxZNout3difsAtS9k+13lEhJiJ2ntzVrXNJt/Bd94Z1WytJW0nTHmiutoLtGsq8yt3PPU16RRQB5t4h1mw8dNpmheH5jfA3kdzdXMany7eJGyck9z0ArF8Tqdc+IWqwaRqMkeoR6cscKRO0YmljZi8LkdcrmvYURI12oiqPRRinUAcn4T8Q6FN4SjubOOPT7W0jxcWzKV+ynuG/XnvWd8J722n8LS20UgM0V1M8ibSCoZ2Kn8RXe0UAeZeF/E2k+El1nSdduvsN2mpTzRrIjfvI3bKsvHNZ40PVLv4ZTXlvZSm4Ortq1vasMSPF5m4DHqV5xXrTxRyEF0ViOhIzin0AeV+LfH2m6l4fjk0HXLi01ZXXbaIpWQ5YBg6kdhmtHXpY/DPjnQdX1GaY6cthLZyXkg3bXypBkIHf1r0Dyo/M3+Wu/GN2OfzpzKHUqwBB7GgDgNP1G18T/Eq21PSXNxp9hp8kUtyFIQyO4woJ6nAzXF3934PvPEHii+1aW5djNHLZtbeZuk2oMgfLt6rj5q9yRFRQqqFA7AYp1AHm/i7UfCGoX1tb+IBJY3S2SXdreKzLIu9j8qsvJIx06c1zuoa1qF14A0rQdUu3S+1S4/1l6pB+yBiVaXHPzbQPU17O8UchBdFYjoSM4p9AHlF5e6l4W+IOlahr97pjC7gNpKtlEybI85R2BzwG4zXq9FFACVRu9G0zUDm80+0uT6zQK5/UVfooE0nuQW1tBZW0dtbQpFDGNqRoMBR7Cp6KKBhRRRQBnNoOkOxZtNtCxO4kxL1pP8AhH9H/wCgZaf9+lrnrmbWY7u/mWDUGgl+1RQKnVWKxBDjPAysmG9/eqstrr5ttWt999LJ5QeK4WSSIrIuP3ajOGHU7hjPfNAHV/8ACP6P/wBAy0/79LR/wj+j/wDQMtP+/S1zl6L+11NUuDqR0sXhQeRK285iiEfzZ3Fd3mZweuM1a0CbWjrt+9/b3C2V2Wkg8xgRDsbaF2j7u5dp57g0AbP/AAj+j/8AQMtP+/S0f8I/o/8A0DLT/v0taVFAGb/wj+j/APQMtP8Av0tH/CP6P/0DLT/v0taVFAGb/wAI/o//AEDLT/v0tH/CP6P/ANAy0/79LWlRQBm/8I/o/wD0DLT/AL9LR/wj+j/9Ay0/79LWlRQBm/8ACP6P/wBAy0/79LR/wj+j/wDQMtP+/S1pUUAZv/CP6P8A9Ay0/wC/S1pUUUAFFFFABRRRQAUUUUAFFFFACFVbGQDj1paKKACiiigAooooAKKKKACiiigAooooAKKKKAP/2Q==";
    const NORMAL_SWAP_LOGO_RIGHT_B64 = "data:image/jpeg;base64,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";

    function formatShiftForNormalPdf(rawCode) {
      const clean = String(rawCode || '').split('|')[0].trim();
      if (!clean || clean === 'AUTO') return '';
      const codes = typeof parseShiftCodesList === 'function'
        ? parseShiftCodesList(clean)
        : clean.split('+').map((c) => c.trim().toUpperCase()).filter(Boolean);
      const mapNormalLabel = (c) => {
        const up = String(c || '').toUpperCase();
        if (up === 'T0' || up === '00-08') return 'T0(00-08)';
        if (up === 'T1' || up === '08-16') return 'T1(08-16)';
        if (up === 'T2' || up === '08-19') return 'T2(08-19)';
        if (up === 'T3' || up === '16-00') return 'T3(16-00)';
        return typeof getShiftConfig === 'function' ? (getShiftConfig(up).code || up) : up;
      };
      if (codes.length === 0) return mapNormalLabel(clean);
      return codes.map(mapNormalLabel).join(' + ');
    }

    function buildNormalSwapFormData(rule) {
      const el1 = getElementById(rule.el1) || {};
      const el2 = rule.el2 ? (getElementById(rule.el2) || {}) : {};
      const todayPT = formatDatePT(formatDateISO(new Date()));

      const trocaDatePT = rule.startDate ? formatDatePT(rule.startDate) : '';
      const trocaTurno = formatShiftForNormalPdf(rule.shiftCode1 || rule.shiftCode || '');

      const hasDestroca = Boolean(rule.endDate);
      const destrocaDatePT = hasDestroca ? formatDatePT(rule.endDate) : '';
      const destrocaTurno = hasDestroca ? formatShiftForNormalPdf(rule.shiftCode2 || '') : '';

      return {
        reqSrh: String(el1.srh || '').trim(),
        reqScaleNum: String(el1.scaleNum || '').trim(),
        reqName: String(el1.name || '').trim().toUpperCase(),
        trocaDatePT,
        trocaTurno,
        trocaSignDatePT: todayPT,
        accSrh: String(el2.srh || '').trim(),
        accScaleNum: String(el2.scaleNum || '').trim(),
        accName: String(el2.name || '').trim().toUpperCase(),
        destrocaDatePT,
        destrocaTurno,
        destrocaSignDatePT: todayPT,
        el1,
        el2
      };
    }

    function renderNormalSwapSheetHTMLPreview(rule) {
      const d = buildNormalSwapFormData(rule);
      const esc = escapeSheetHtml;

      const declHtml = `
        <div style="font-size:11px;font-style:italic;line-height:1.45;margin:10px 0 18px 0;">
          Declaro ter conhecimento de todo o conteúdo da Circular nº 01/GDG/2016, que consta no verso deste<br/>
          requerimento e cumprir com o disposto no nº 4, alíneas c) e d), e nº 5.
        </div>
      `;

      return `
        <div style="width:740px;margin:0 auto;padding:28px 48px 26px 48px;font-family:Arial,Helvetica,sans-serif;color:#000;background:#fff;box-sizing:border-box;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;">
            <img src="${NORMAL_SWAP_LOGO_LEFT_B64}" alt="República Portuguesa - Justiça" style="height:56px;width:auto;object-fit:contain;" />
            <img src="${NORMAL_SWAP_LOGO_RIGHT_B64}" alt="DGRSP" style="height:52px;width:auto;object-fit:contain;" />
          </div>

          <div style="text-align:center;margin-bottom:22px;">
            <div style="font-size:15px;font-weight:700;line-height:1.35;">Trocas/Destrocas</div>
            <div style="font-size:13px;font-weight:400;line-height:1.35;">Anexo à Circular nº 01/GDG/2016</div>
          </div>

          <!-- 1 - Troca -->
          <div style="font-size:13px;font-weight:400;margin-bottom:10px;">1 - Troca</div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:14px;font-size:13px;">
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Nº SRH:</span>
              <span style="display:inline-block;min-width:110px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;">${esc(d.reqSrh)}</span>
            </div>
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Nº de escala:</span>
              <span style="display:inline-block;min-width:92px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;">${esc(d.reqScaleNum)}</span>
            </div>
          </div>

          <div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:14px;font-size:13px;">
            <span style="white-space:nowrap;">Nome do Requerente:</span>
            <span style="flex:1;border-bottom:1px solid #999;padding:0 6px 2px 6px;">${esc(d.reqName)}</span>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:8px;font-size:13px;">
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Data da Troca:</span>
              <span style="display:inline-block;min-width:110px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;">${esc(d.trocaDatePT)}</span>
            </div>
            <div style="padding-right:22px;">
              <span style="display:inline-block;min-width:116px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;white-space:nowrap;">${esc(d.trocaTurno)}</span>
            </div>
          </div>

          ${declHtml}

          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;margin-bottom:24px;font-size:13px;">
            <div style="display:flex;align-items:flex-end;gap:6px;flex:1;">
              <span>Assinatura:</span>
              <span style="flex:1;border-bottom:1px solid #000;height:16px;"></span>
            </div>
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Data:</span>
              <span style="display:inline-block;min-width:90px;border-bottom:1px solid #999;text-align:center;padding:0 4px 2px 4px;">${esc(d.trocaSignDatePT)}</span>
            </div>
          </div>

          <!-- 2 - Destroca -->
          <div style="font-size:13px;font-weight:400;margin-bottom:10px;">2 - Destroca</div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:14px;font-size:13px;">
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Nº SRH:</span>
              <span style="display:inline-block;min-width:110px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;">${esc(d.accSrh)}</span>
            </div>
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Nº de escala:</span>
              <span style="display:inline-block;min-width:92px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;">${esc(d.accScaleNum)}</span>
            </div>
          </div>

          <div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:14px;font-size:13px;">
            <span style="white-space:nowrap;">Nome do Aceitante:</span>
            <span style="flex:1;border-bottom:1px solid #999;padding:0 6px 2px 6px;">${esc(d.accName)}</span>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:8px;font-size:13px;">
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Data da destroca:</span>
              <span style="display:inline-block;min-width:110px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;">${esc(d.destrocaDatePT)}</span>
            </div>
            <div style="padding-right:22px;">
              <span style="display:inline-block;min-width:116px;border-bottom:1px solid #999;text-align:center;padding:0 6px 2px 6px;white-space:nowrap;">${esc(d.destrocaTurno)}</span>
            </div>
          </div>

          ${declHtml}

          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;margin-bottom:24px;font-size:13px;">
            <div style="display:flex;align-items:flex-end;gap:6px;flex:1;">
              <span>Assinatura:</span>
              <span style="flex:1;border-bottom:1px solid #000;height:16px;"></span>
            </div>
            <div style="display:flex;align-items:flex-end;gap:6px;">
              <span>Data:</span>
              <span style="display:inline-block;min-width:90px;border-bottom:1px solid #999;text-align:center;padding:0 4px 2px 4px;">${esc(d.destrocaSignDatePT)}</span>
            </div>
          </div>

          <!-- 3 - Parecer/decisão da chefia da corporação -->
          <div style="font-size:13px;margin-bottom:4px;">3 - Parecer/decisão da chefia da corporação</div>
          <div style="border:1px solid #000;height:66px;padding:6px 8px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:12px;font-size:13px;box-sizing:border-box;">
            <div style="display:flex;align-items:flex-end;gap:6px;flex:1;">
              <span>Assinatura:</span>
              <span style="flex:1;border-bottom:1px solid #000;height:14px;"></span>
            </div>
            <div style="display:flex;align-items:flex-end;gap:4px;">
              <span>Data:</span>
              <span style="display:inline-block;width:28px;border-bottom:1px solid #000;height:14px;"></span>
              <span style="display:inline-block;width:28px;border-bottom:1px solid #000;height:14px;"></span>
              <span style="display:inline-block;width:44px;border-bottom:1px solid #000;height:14px;"></span>
            </div>
          </div>

          <!-- 4 - Decisão do dirigente (se aplicável) -->
          <div style="font-size:13px;margin-bottom:4px;">4 - Decisão do dirigente (se aplicável)</div>
          <div style="border:1px solid #000;height:66px;padding:6px 8px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:26px;font-size:13px;box-sizing:border-box;">
            <div style="display:flex;align-items:flex-end;gap:6px;flex:1;">
              <span>Assinatura:</span>
              <span style="flex:1;border-bottom:1px solid #000;height:14px;"></span>
            </div>
            <div style="display:flex;align-items:flex-end;gap:4px;">
              <span>Data:</span>
              <span style="display:inline-block;width:28px;border-bottom:1px solid #000;height:14px;"></span>
              <span style="display:inline-block;width:28px;border-bottom:1px solid #000;height:14px;"></span>
              <span style="display:inline-block;width:44px;border-bottom:1px solid #000;height:14px;"></span>
            </div>
          </div>

          <!-- Rodapé institucional -->
          <div style="border-top:1px solid #000;padding-top:10px;display:flex;font-size:9.5px;line-height:1.4;color:#000;">
            <div style="flex:1.15;padding-right:14px;">
              <div>Direção-Geral de Reinserção e Serviços Prisionais</div>
              <div>Morada 1: Travessa Cruz do Torel, 1 – 1150-122 Lisboa</div>
              <div>Morada 2: Rua Braamcamp, 90 – 1250-052 Lisboa</div>
              <div>Tel. (+351) 218 812 200 | Fax (+351) 218 853 653</div>
              <div>correio.dgrsp@dgrsp.mj.pt &nbsp;|&nbsp; dgrsp.justiça.gov.pt</div>
            </div>
            <div style="border-left:1px solid #000;padding-left:14px;flex:1;">
              <div>Estabelecimento Prisional de Caldas da Rainha</div>
              <div>Rua Major Pascoal Pires, 2500-232 Caldas da Rainha</div>
              <div>Tel. (+351) 262 830 240 | Fax (+351) 262 831 500</div>
              <div>epcaldasrainha@dgrsp.mj.pt</div>
            </div>
          </div>
        </div>
      `;
    }

    function drawNormalSwapPageOnJsPDF(doc, rule) {
      const d = buildNormalSwapFormData(rule);

      doc.setTextColor(0, 0, 0);
      doc.setDrawColor(0, 0, 0);

      // Logótipos oficiais
      try {
        doc.addImage(NORMAL_SWAP_LOGO_LEFT_B64, 'JPEG', 29.1, 10.3, 40.0, 16.2);
        doc.addImage(NORMAL_SWAP_LOGO_RIGHT_B64, 'JPEG', 151.2, 11.4, 32.4, 15.1);
      } catch (e) {
        console.warn('[Turnos EP] Aviso ao desenhar logótipos no PDF:', e);
      }

      // Cabeçalho
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Trocas/Destrocas', 105, 41.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text('Anexo à Circular nº 01/GDG/2016', 105, 47.5, { align: 'center' });

      const drawGrayUnderline = (x1, y, x2) => {
        doc.setDrawColor(160, 160, 160);
        doc.setLineWidth(0.35);
        doc.line(x1, y, x2, y);
        doc.setDrawColor(0, 0, 0);
      };

      const drawBlackLine = (x1, y, x2, lw = 0.35) => {
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(lw);
        doc.line(x1, y, x2, y);
      };

      // ==================== 1 - TROCA ====================
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text('1 - Troca', 25.1, 56.5);

      doc.text('Nº SRH:', 25.1, 64.5);
      drawGrayUnderline(40.6, 65.5, 71.0);
      if (d.reqSrh) doc.text(d.reqSrh, 55.8, 64.5, { align: 'center' });

      doc.text('Nº de escala:', 143.2, 64.5);
      drawGrayUnderline(167.8, 65.5, 192.9);
      if (d.reqScaleNum) doc.text(d.reqScaleNum, 180.35, 64.5, { align: 'center' });

      doc.text('Nome do Requerente:', 25.1, 76.7);
      drawGrayUnderline(64.6, 77.7, 192.1);
      if (d.reqName) doc.text(d.reqName, 66.0, 76.7);

      doc.text('Data da Troca:', 25.1, 87.6);
      drawGrayUnderline(52.5, 88.6, 82.1);
      if (d.trocaDatePT) doc.text(d.trocaDatePT, 67.3, 87.6, { align: 'center' });

      drawGrayUnderline(159.0, 88.6, 192.0);
      if (d.trocaTurno) {
        doc.setFontSize(d.trocaTurno.length > 12 ? 8.5 : 11);
        doc.text(d.trocaTurno, 175.5, 87.6, { align: 'center' });
        doc.setFontSize(11);
      }

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      doc.text('Declaro ter conhecimento de todo o conteúdo da Circular nº 01/GDG/2016, que consta no verso deste', 25.1, 97.3);
      doc.text('requerimento e cumprir com o disposto no nº 4, alíneas c) e d), e nº 5.', 25.1, 103.3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text('Assinatura:', 25.1, 114.4);
      drawBlackLine(47.9, 115.3, 153.7, 0.35);

      doc.text('Data:', 157.9, 114.4);
      drawGrayUnderline(168.8, 115.3, 192.9);
      if (d.trocaSignDatePT) doc.text(d.trocaSignDatePT, 180.85, 114.4, { align: 'center' });

      // ==================== 2 - DESTROCA ====================
      doc.text('2 - Destroca', 25.1, 126.4);

      doc.text('Nº SRH:', 25.1, 134.5);
      drawGrayUnderline(40.6, 135.5, 71.0);
      if (d.accSrh) doc.text(d.accSrh, 55.8, 134.5, { align: 'center' });

      doc.text('Nº de escala:', 142.7, 135.4);
      drawGrayUnderline(166.5, 136.4, 191.8);
      if (d.accScaleNum) doc.text(d.accScaleNum, 179.15, 135.4, { align: 'center' });

      doc.text('Nome do Aceitante:', 25.1, 147.6);
      drawGrayUnderline(61.6, 148.6, 192.0);
      if (d.accName) doc.text(d.accName, 63.0, 147.6);

      doc.text('Data da destroca:', 24.3, 161.6);
      drawGrayUnderline(57.6, 162.6, 87.2);
      if (d.destrocaDatePT) doc.text(d.destrocaDatePT, 72.4, 161.6, { align: 'center' });

      drawGrayUnderline(159.0, 162.6, 192.0);
      if (d.destrocaTurno) {
        doc.setFontSize(d.destrocaTurno.length > 12 ? 8.5 : 11);
        doc.text(d.destrocaTurno, 175.5, 161.6, { align: 'center' });
        doc.setFontSize(11);
      }

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      doc.text('Declaro ter conhecimento de todo o conteúdo da Circular nº 01/GDG/2016, que consta no verso deste', 25.1, 171.2);
      doc.text('requerimento e cumprir com o disposto no nº 4, alíneas c) e d), e nº 5.', 25.1, 177.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.text('Assinatura:', 25.1, 188.3);
      drawBlackLine(47.9, 189.0, 154.0, 0.35);

      doc.text('Data:', 157.9, 188.3);
      drawGrayUnderline(168.8, 189.0, 193.0);
      if (d.destrocaSignDatePT) doc.text(d.destrocaSignDatePT, 180.9, 188.3, { align: 'center' });

      // ==================== 3 - PARECER/DECISÃO DA CHEFIA ====================
      doc.text('3 - Parecer/decisão da chefia da corporação', 24.5, 200.3);
      doc.setLineWidth(0.3);
      doc.rect(24.0, 203.2, 169.0, 16.9);
      doc.text('Assinatura:', 25.2, 217.2);
      drawBlackLine(48.0, 217.8, 148.0, 0.3);
      doc.text('Data:', 149.2, 217.2);
      drawBlackLine(161.9, 217.8, 169.9, 0.3);
      drawBlackLine(170.9, 217.8, 178.9, 0.3);
      drawBlackLine(179.9, 217.8, 191.9, 0.3);

      // ==================== 4 - DECISÃO DO DIRIGENTE ====================
      doc.text('4 - Decisão do dirigente (se aplicável)', 25.1, 226.4);
      doc.setLineWidth(0.3);
      doc.rect(24.0, 229.9, 169.0, 16.9);
      doc.text('Assinatura:', 25.1, 244.0);
      drawBlackLine(47.9, 244.6, 147.9, 0.3);
      doc.text('Data:', 149.1, 244.0);
      drawBlackLine(161.8, 244.6, 169.8, 0.3);
      drawBlackLine(170.8, 244.6, 178.8, 0.3);
      drawBlackLine(179.7, 244.6, 191.7, 0.3);

      // ==================== RODAPÉ INSTITUCIONAL ====================
      drawBlackLine(24.1, 257.0, 193.1, 0.35);
      doc.setLineWidth(0.35);
      doc.line(119.7, 261.2, 119.7, 275.7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('Direção-Geral de Reinserção e Serviços Prisionais', 25.1, 261.5);
      doc.text('Morada 1: Travessa Cruz do Torel, 1 – 1150-122 Lisboa', 25.1, 264.8);
      doc.text('Morada 2: Rua Braamcamp, 90 – 1250-052 Lisboa', 25.1, 268.1);
      doc.text('Tel. (+351) 218 812 200 | Fax (+351) 218 853 653', 25.1, 271.4);
      doc.text('correio.dgrsp@dgrsp.mj.pt   |   dgrsp.justiça.gov.pt', 25.1, 274.7);

      doc.text('Estabelecimento Prisional de Caldas da Rainha', 123.3, 264.3);
      doc.text('Rua Major Pascoal Pires, 2500-232 Caldas da Rainha', 123.3, 267.6);
      doc.text('Tel. (+351) 262 830 240 | Fax (+351) 262 831 500', 123.3, 270.9);
      doc.text('epcaldasrainha@dgrsp.mj.pt', 123.3, 274.2);
    }

    function generateJsPDFForSwap(rule, singleSlotIdx = null) {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        showToast('Biblioteca PDF a carregar. Tente novamente dentro de instantes.');
        return null;
      }
      const { jsPDF } = window.jspdf;

      // Folha oficial A4 Vertical (Anexo à Circular nº 01/GDG/2016) exclusiva para Trocas Normais
      if (rule.category === 'normal') {
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        drawNormalSwapPageOnJsPDF(doc, rule);
        const el1 = getElementById(rule.el1);
        const el1Name = getElementScaleNameForSheet(el1) || 'Requerente';
        const safeName = el1Name.replace(/[^a-zA-Z0-9_-]/g, '_');
        return {
          doc,
          fileName: `Troca_Normal_${safeName}_${rule.startDate || 'sem_data'}.pdf`
        };
      }

      // Folha oficial A4 Horizontal (Anexo Circular 1-GDG-2026) para Trocas Certas (1/2 e 2/4)
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const { monthLabel, slots } = buildSwapSheetDataForRule(rule);

      if (singleSlotIdx !== null && slots[singleSlotIdx]) {
        drawSingleSwapPageOnJsPDF(doc, monthLabel, slots[singleSlotIdx]);
        const s = slots[singleSlotIdx];
        const elName = getElementScaleNameForSheet(s.element) || s.slotTitle;
        const safeName = elName.replace(/[^a-zA-Z0-9_-]/g, '_');
        return {
          doc,
          fileName: `Trocas_${s.slotTitle.replace(/\s+/g, '_')}_${safeName}_${rule.startDate}.pdf`
        };
      } else {
        slots.forEach((s, idx) => {
          if (idx > 0) doc.addPage('a4', 'landscape');
          drawSingleSwapPageOnJsPDF(doc, monthLabel, s);
        });
        return {
          doc,
          fileName: `Trocas_Todos_Elementos_${rule.startDate}_a_${rule.endDate}.pdf`
        };
      }
    }

    function openSwapPdfModal(ruleId) {
      const rule = appState.swapRules.find((r) => Number(r.id) === Number(ruleId));
      if (!rule) return;

      currentPdfSwapRuleId = Number(rule.id);
      currentPdfElementSlotIdx = 0;

      const isNormal = rule.category === 'normal';
      const tipoLabel = isNormal
        ? 'Troca Normal'
        : (rule.subType === '1_2' ? 'Troca Certa 1/2' : `Troca Certa 2/4 (${rule.elevador || '16-00'})`);

      document.getElementById('swapPdfModalTitle').textContent = isNormal
        ? `Folha de Trocas/Destrocas — ${tipoLabel}`
        : `Folhas de Trocas — ${tipoLabel}`;

      if (isNormal) {
        const dateText = rule.endDate
          ? `Troca: ${formatDatePT(rule.startDate)} • Destroca: ${formatDatePT(rule.endDate)}`
          : `Troca: ${formatDatePT(rule.startDate)} • Destroca: Por definir`;
        document.getElementById('swapPdfModalSubtitle').textContent = `${dateText} • Anexo à Circular nº 01/GDG/2016`;
      } else {
        document.getElementById('swapPdfModalSubtitle').textContent = `Período: ${formatDatePT(rule.startDate)} a ${formatDatePT(rule.endDate)} • Anexo Circular 1-GDG-2026`;
      }

      const btnAll = document.getElementById('btnDownloadAllSwapPdfs');
      if (btnAll) btnAll.classList.toggle('hidden', isNormal);

      renderSwapPdfModalContent();
      document.getElementById('swapPdfModal').classList.remove('hidden');
    }

    function renderSwapPdfModalContent() {
      const rule = appState.swapRules.find((r) => Number(r.id) === Number(currentPdfSwapRuleId));
      if (!rule) return;

      const tabsWrap = document.getElementById('swapPdfElementTabs');

      if (rule.category === 'normal') {
        const el1 = getElementById(rule.el1);
        const el2 = rule.el2 ? getElementById(rule.el2) : null;
        const lbl1 = el1 ? `${el1.scaleNum ? `[${el1.scaleNum}] ` : ''}${getElementScaleNameForSheet(el1)}` : 'Não definido';
        const lbl2 = el2 ? `${el2.scaleNum ? `[${el2.scaleNum}] ` : ''}${getElementScaleNameForSheet(el2)}` : 'Por definir';

        tabsWrap.innerHTML = `
          <div class="col-span-full p-2.5 rounded-xl border border-amber-400 bg-amber-500/15 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <div><span class="font-extrabold">Folha Única (A4 Vertical)</span> • Requerente: <strong class="text-white">${escapeSheetHtml(lbl1)}</strong> ↔ Aceitante: <strong class="text-white">${escapeSheetHtml(lbl2)}</strong></div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40">Circular nº 01/GDG/2016</span>
          </div>
        `;
        document.getElementById('swapPdfSheetPreview').innerHTML = renderNormalSwapSheetHTMLPreview(rule);
        return;
      }

      const { monthLabel, slots } = buildSwapSheetDataForRule(rule);
      if (currentPdfElementSlotIdx >= slots.length) currentPdfElementSlotIdx = 0;

      tabsWrap.innerHTML = slots.map((s, idx) => {
        const isActive = idx === currentPdfElementSlotIdx;
        const elLabel = s.element
          ? `${s.element.scaleNum ? `[${s.element.scaleNum}] ` : ''}${getElementScaleNameForSheet(s.element)}`
          : 'Não definido';
        return `
          <button type="button" data-slot-idx="${idx}"
            class="btn-pdf-slot-tab p-2.5 rounded-xl border text-left transition ${isActive
              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-800'}">
            <div class="font-extrabold text-xs">${s.slotTitle}</div>
            <div class="text-[11px] truncate opacity-90">${elLabel}</div>
          </button>
        `;
      }).join('');

      tabsWrap.querySelectorAll('.btn-pdf-slot-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentPdfElementSlotIdx = Number(btn.dataset.slotIdx);
          renderSwapPdfModalContent();
        });
      });

      const activeSlot = slots[currentPdfElementSlotIdx];
      document.getElementById('swapPdfSheetPreview').innerHTML = renderSwapSheetHTMLPreview(monthLabel, activeSlot);
    }

    function downloadCurrentSwapPdf(allElements = false) {
      const rule = appState.swapRules.find((r) => Number(r.id) === Number(currentPdfSwapRuleId));
      if (!rule) return;
      const result = generateJsPDFForSwap(rule, allElements ? null : currentPdfElementSlotIdx);
      if (!result) return;
      result.doc.save(result.fileName);
      showToast(`PDF transferido: ${result.fileName}`);
    }

    async function shareCurrentSwapPdf() {
      const rule = appState.swapRules.find((r) => Number(r.id) === Number(currentPdfSwapRuleId));
      if (!rule) return;
      const result = generateJsPDFForSwap(rule, currentPdfElementSlotIdx);
      if (!result) return;

      const pdfBlob = result.doc.output('blob');
      const pdfFile = new File([pdfBlob], result.fileName, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({
            title: rule.category === 'normal' ? 'Trocas/Destrocas — Anexo à Circular nº 01/GDG/2016' : 'Registo de Trocas de Serviço',
            text: `Folha de Trocas de Serviço (${result.fileName})`,
            files: [pdfFile]
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      result.doc.save(result.fileName);
      showToast('PDF transferido! Utilize o menu de partilha do dispositivo (Gmail, WhatsApp, Files) para enviar o ficheiro guardado.');
    }

    function closeSwapPdfModal() {
      document.getElementById('swapPdfModal').classList.add('hidden');
    }
