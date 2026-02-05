// 春节人情账计算器主程序

// 关系权重映射
const RELATIONSHIP_WEIGHTS = {
    '直系亲属': 5,
    '近亲': 4,
    '远亲': 3,
    '朋友': 3,
    '同事': 2,
    '其他': 1
};

// 数据存储键
const STORAGE_KEY = 'spring_red_envelope_records';

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    initYears();
    initTabs();
    initRecordForm();
    loadRecords();
    updateStatistics();
    updateComparison();
    updateSuggestion();
});

// 初始化年份选择器
function initYears() {
    const currentYear = new Date().getFullYear();
    const yearSelects = document.querySelectorAll('#year, #compareYear1, #compareYear2');
    
    yearSelects.forEach(select => {
        select.innerHTML = '';
        for (let year = currentYear + 1; year >= currentYear - 10; year--) {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year + '年';
            select.appendChild(option);
        }
        if (select.id === 'year') {
            select.value = currentYear;
        } else if (select.id === 'compareYear2') {
            select.value = currentYear;
        } else if (select.id === 'compareYear1') {
            select.value = currentYear - 1;
        }
    });
}

// 初始化标签页
function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const tabId = this.getAttribute('data-tab');
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            this.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
}

// 初始化记录表单
function initRecordForm() {
    const form = document.getElementById('recordForm');
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        saveRecord();
    });

    document.getElementById('viewAllRecords').addEventListener('click', function() {
        openModal();
    });
}

// 保存记录
function saveRecord() {
    const type = document.getElementById('type').value;
    const amount = parseFloat(document.getElementById('amount').value);
    const target = document.getElementById('target').value.trim();
    const relationship = document.getElementById('relationship').value;
    const year = document.getElementById('year').value;
    const note = document.getElementById('note').value.trim();

    const record = {
        id: Date.now(),
        type,
        amount,
        target,
        relationship,
        year,
        note,
        createdAt: new Date().toISOString()
    };

    const records = getRecords();
    records.push(record);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));

    // 清空表单
    document.getElementById('amount').value = '';
    document.getElementById('target').value = '';
    document.getElementById('note').value = '';

    // 刷新显示
    loadRecords();
    updateStatistics();
    updateComparison();
    updateSuggestion();

    // 显示成功提示
    showToast('记录保存成功！🧧');
}

// 获取所有记录
function getRecords() {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
}

// 加载并显示记录
function loadRecords() {
    const records = getRecords();
    const recentContainer = document.getElementById('recentRecords');
    const allRecordsContainer = document.getElementById('allRecordsList');
    
    // 显示最近5条记录
    const recentRecords = [...records].reverse().slice(0, 5);
    recentContainer.innerHTML = recentRecords.length > 0 
        ? recentRecords.map(record => createRecordHTML(record)).join('')
        : '<p style="text-align: center; color: #999; padding: 20px;">暂无记录</p>';

    // 显示全部记录
    allRecordsContainer.innerHTML = records.length > 0
        ? records.reverse().map(record => createRecordHTML(record)).join('')
        : '<p style="text-align: center; color: #999; padding: 20px;">暂无记录</p>';

    // 更新回礼建议中的对象列表
    updateSuggestionTargetList(records);
}

// 创建记录HTML
function createRecordHTML(record) {
    const typeClass = record.type === 'receive' ? 'type-receive' : 'type-give';
    const amountClass = record.type === 'receive' ? 'receive' : 'give';
    const typeText = record.type === 'receive' ? '🔴 收入' : '🔵 支出';
    
    return `
        <div class="record-item ${typeClass}">
            <div class="record-info">
                <div class="record-name">${record.target}</div>
                <div class="record-details">
                    ${typeText} | ${record.relationship} | ${record.year}年
                    ${record.note ? ` | ${record.note}` : ''}
                </div>
            </div>
            <div class="record-amount ${amountClass}">
                ${record.type === 'receive' ? '+' : '-'}¥${record.amount.toFixed(2)}
            </div>
            <div class="record-actions">
                <button class="btn-delete" onclick="deleteRecord(${record.id})">删除</button>
            </div>
        </div>
    `;
}

// 删除记录
function deleteRecord(id) {
    if (!confirm('确定要删除这条记录吗？')) return;
    
    const records = getRecords();
    const filteredRecords = records.filter(r => r.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredRecords));
    
    loadRecords();
    updateStatistics();
    updateComparison();
    updateSuggestion();
    
    showToast('记录已删除');
}

// 更新统计信息
function updateStatistics() {
    const records = getRecords();
    
    // 总体统计
    let totalReceive = 0;
    let totalGive = 0;
    let totalCount = records.length;
    
    records.forEach(record => {
        if (record.type === 'receive') {
            totalReceive += record.amount;
        } else {
            totalGive += record.amount;
        }
    });

    document.getElementById('totalReceive').textContent = `¥${totalReceive.toFixed(2)}`;
    document.getElementById('totalGive').textContent = `¥${totalGive.toFixed(2)}`;
    document.getElementById('balance').textContent = `¥${(totalReceive - totalGive).toFixed(2)}`;
    document.getElementById('totalCount').textContent = totalCount;

    // 个人统计
    updatePersonStats(records);

    // 关系分布
    updateRelationshipChart(records);
}

// 更新个人统计
function updatePersonStats(records) {
    const personData = {};

    records.forEach(record => {
        if (!personData[record.target]) {
            personData[record.target] = {
                receive: 0,
                give: 0,
                relationship: record.relationship
            };
        }
        if (record.type === 'receive') {
            personData[record.target].receive += record.amount;
        } else {
            personData[record.target].give += record.amount;
        }
    });

    const container = document.getElementById('personStats');
    const html = Object.entries(personData)
        .sort((a, b) => b[1].receive - a[1].receive)
        .map(([name, data]) => {
            const net = data.receive - data.give;
            const netClass = net >= 0 ? 'net-positive' : 'net-negative';
            const netText = net >= 0 ? '+' : '';
            
            return `
                <div class="person-stat-item">
                    <div class="person-stat-name">
                        ${name}
                        <div style="font-size: 0.9em; color: #999; margin-top: 5px;">
                            ${data.relationship}
                        </div>
                    </div>
                    <div class="person-stat-details">
                        <div>收入: <span style="color: #4caf50;">¥${data.receive.toFixed(2)}</span></div>
                        <div>支出: <span style="color: #2196f3;">¥${data.give.toFixed(2)}</span></div>
                        <div class="person-stat-net ${netClass}">
                            净: ${netText}¥${net.toFixed(2)}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

    container.innerHTML = html || '<p style="text-align: center; color: #999; padding: 20px;">暂无数据</p>';
}

// 更新关系分布
function updateRelationshipChart(records) {
    const relationshipData = {};

    records.forEach(record => {
        if (!relationshipData[record.relationship]) {
            relationshipData[record.relationship] = 0;
        }
        relationshipData[record.relationship]++;
    });

    const maxCount = Math.max(...Object.values(relationshipData), 1);
    const container = document.getElementById('relationshipChart');

    const html = Object.entries(relationshipData)
        .sort((a, b) => b[1] - a[1])
        .map(([relationship, count]) => {
            const percentage = (count / maxCount) * 100;
            return `
                <div class="relationship-bar">
                    <div class="relationship-label">${relationship}</div>
                    <div class="relationship-bar-fill" style="width: ${percentage}%;">
                        ${count}笔
                    </div>
                    <div class="relationship-count">${count}</div>
                </div>
            `;
        }).join('');

    container.innerHTML = html || '<p style="text-align: center; color: #999; padding: 20px;">暂无数据</p>';
}

// 更新对比信息
function updateComparison() {
    const year1 = document.getElementById('compareYear1').value;
    const year2 = document.getElementById('compareYear2').value;

    const stats1 = calculateYearStats(year1);
    const stats2 = calculateYearStats(year2);

    const container = document.getElementById('comparisonResult');
    const changeClass = (value) => value >= 0 ? 'change-positive' : 'change-negative';
    const changeText = (value) => value >= 0 ? '+' : '';

    container.innerHTML = `
        <div class="comparison-card">
            <h4>📊 ${year1}年</h4>
            <div class="comparison-value" style="color: #4caf50;">
                收入: ¥${stats1.receive.toFixed(2)}
            </div>
            <div class="comparison-value" style="color: #2196f3;">
                支出: ¥${stats1.give.toFixed(2)}
            </div>
            <div class="comparison-value" style="color: #e65100;">
                净: ¥${(stats1.receive - stats1.give).toFixed(2)}
            </div>
            <div style="margin-top: 10px; color: #666;">
                记录数: ${stats1.count}
            </div>
        </div>
        <div class="comparison-card">
            <h4>📊 ${year2}年</h4>
            <div class="comparison-value" style="color: #4caf50;">
                收入: ¥${stats2.receive.toFixed(2)}
            </div>
            <div class="comparison-value" style="color: #2196f3;">
                支出: ¥${stats2.give.toFixed(2)}
            </div>
            <div class="comparison-value" style="color: #e65100;">
                净: ¥${(stats2.receive - stats2.give).toFixed(2)}
            </div>
            <div style="margin-top: 10px; color: #666;">
                记录数: ${stats2.count}
            </div>
        </div>
        <div class="comparison-card">
            <h4>📈 变化 (${year1} → ${year2})</h4>
            <div class="comparison-change ${changeClass(stats2.receive - stats1.receive)}">
                收入: ${changeText(stats2.receive - stats1.receive)}¥${(stats2.receive - stats1.receive).toFixed(2)}
            </div>
            <div class="comparison-change ${changeClass(stats2.give - stats1.give)}">
                支出: ${changeText(stats2.give - stats1.give)}¥${(stats2.give - stats1.give).toFixed(2)}
            </div>
            <div class="comparison-change ${changeClass((stats2.receive - stats2.give) - (stats1.receive - stats1.give))}">
                净: ${changeText((stats2.receive - stats2.give) - (stats1.receive - stats1.give))}¥${((stats2.receive - stats2.give) - (stats1.receive - stats1.give)).toFixed(2)}
            </div>
        </div>
    `;

    // 更新年度趋势
    updateYearlyTrend();
}

// 计算年度统计
function calculateYearStats(year) {
    const records = getRecords().filter(r => r.year === year);
    
    let receive = 0;
    let give = 0;
    
    records.forEach(record => {
        if (record.type === 'receive') {
            receive += record.amount;
        } else {
            give += record.amount;
        }
    });

    return { receive, give, count: records.length };
}

// 更新年度趋势
function updateYearlyTrend() {
    const records = getRecords();
    const yearlyData = {};

    records.forEach(record => {
        if (!yearlyData[record.year]) {
            yearlyData[record.year] = { receive: 0, give: 0 };
        }
        if (record.type === 'receive') {
            yearlyData[record.year].receive += record.amount;
        } else {
            yearlyData[record.year].give += record.amount;
        }
    });

    const sortedYears = Object.keys(yearlyData).sort().reverse();
    const maxAmount = Math.max(
        ...Object.values(yearlyData).flatMap(d => [d.receive, d.give]),
        1
    );

    const container = document.getElementById('yearlyTrend');
    
    const html = sortedYears.map(year => {
        const data = yearlyData[year];
        const receivePercent = (data.receive / maxAmount) * 100;
        const givePercent = (data.give / maxAmount) * 100;
        
        return `
            <div class="trend-item">
                <div class="trend-year">${year}年</div>
                <div class="trend-bar">
                    <div class="trend-bar-income" style="width: ${receivePercent}%; min-width: ${receivePercent > 0 ? '60px' : '0'};">
                        ${receivePercent > 5 ? '¥' + data.receive.toFixed(0) : ''}
                    </div>
                    <div class="trend-bar-expense" style="width: ${givePercent}%; min-width: ${givePercent > 0 ? '60px' : '0'};">
                        ${givePercent > 5 ? '¥' + data.give.toFixed(0) : ''}
                    </div>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = html || '<p style="text-align: center; color: #999; padding: 20px;">暂无数据</p>';
}

// 更新回礼建议对象列表
function updateSuggestionTargetList(records) {
    const targets = [...new Set(records.map(r => r.target))];
    const select = document.getElementById('suggestionTarget');
    
    select.innerHTML = '<option value="">请选择对象</option>';
    targets.forEach(target => {
        const option = document.createElement('option');
        option.value = target;
        option.textContent = target;
        select.appendChild(option);
    });

    // 监听选择变化
    select.onchange = function() {
        calculateSuggestion(this.value);
    };
}

// 计算回礼建议
function calculateSuggestion(target) {
    const container = document.getElementById('suggestionResult');
    
    if (!target) {
        container.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">请选择一个对象来查看回礼建议</p>';
        return;
    }

    const records = getRecords().filter(r => r.target === target);
    
    if (records.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">该对象暂无记录</p>';
        return;
    }

    // 获取关系和权重
    const relationship = records[0].relationship;
    const weight = RELATIONSHIP_WEIGHTS[relationship] || 3;

    // 计算历史平均收入
    const receiveRecords = records.filter(r => r.type === 'receive');
    const avgReceive = receiveRecords.length > 0
        ? receiveRecords.reduce((sum, r) => sum + r.amount, 0) / receiveRecords.length
        : 0;

    // 计算历史平均支出
    const giveRecords = records.filter(r => r.type === 'give');
    const avgGive = giveRecords.length > 0
        ? giveRecords.reduce((sum, r) => sum + r.amount, 0) / giveRecords.length
        : 0;

    // 计算建议金额
    let suggestion = 0;
    let reasons = [];

    if (avgReceive > 0) {
        // 基于历史收入计算（回礼建议）
        suggestion = Math.round(avgReceive * 1.1); // 适当增加10%
        reasons.push(`基于历史平均收入 ¥${avgReceive.toFixed(2)}，建议回礼金额为历史收入的110%`);
    } else {
        // 基于关系权重计算
        const baseAmount = 200; // 基础金额
        suggestion = baseAmount * weight;
        reasons.push(`基于关系权重 ${weight}，建议金额为 ¥${baseAmount} × ${weight}`);
    }

    // 如果有支出历史，考虑平衡
    if (avgGive > 0 && avgReceive > 0) {
        const net = avgReceive - avgGive;
        if (net < 0) {
            suggestion = Math.max(suggestion, avgGive);
            reasons.push(`考虑到历史净收支为负，建议适当提高回礼金额以平衡关系`);
        }
    }

    // 圆整到常用金额
    suggestion = Math.round(suggestion / 50) * 50;

    container.innerHTML = `
        <h3 style="color: var(--dark-red); margin-bottom: 15px;">
            ${target} 的回礼建议
        </h3>
        <div class="suggestion-amount">¥${suggestion}</div>
        <div class="suggestion-reason">
            <strong>建议理由：</strong><br>
            ${reasons.map(r => `• ${r}`).join('<br>')}
        </div>
        <div class="suggestion-history">
            <h5>📋 历史记录摘要</h5>
            <p><strong>关系：</strong>${relationship}（权重：${weight}）</p>
            <p><strong>收入记录：</strong>${receiveRecords.length} 笔，平均 ¥${avgReceive.toFixed(2)}</p>
            <p><strong>支出记录：</strong>${giveRecords.length} 笔，平均 ¥${avgGive.toFixed(2)}</p>
            <p><strong>净收支：</strong>¥${(avgReceive - avgGive).toFixed(2)}</p>
        </div>
        <p style="margin-top: 15px; color: #666; font-size: 0.9em;">
            💡 提示：此建议仅供参考，请根据实际情况和当地习俗灵活调整
        </p>
    `;
}

// 更新回礼建议页面
function updateSuggestion() {
    const records = getRecords();
    updateSuggestionTargetList(records);
}

// 打开弹窗
function openModal() {
    document.getElementById('allRecordsModal').classList.add('active');
}

// 关闭弹窗
function closeModal() {
    document.getElementById('allRecordsModal').classList.remove('active');
}

// 显示提示消息
function showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: linear-gradient(to bottom, var(--bright-red), var(--primary-red));
        color: white;
        padding: 15px 30px;
        border-radius: 25px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        z-index: 2000;
        font-weight: bold;
        animation: slideDown 0.3s ease-out;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);

    // 添加动画样式
    if (!document.getElementById('toast-style')) {
        const style = document.createElement('style');
        style.id = 'toast-style';
        style.textContent = `
            @keyframes slideDown {
                from {
                    opacity: 0;
                    transform: translateX(-50%) translateY(-20px);
                }
                to {
                    opacity: 1;
                    transform: translateX(-50%) translateY(0);
                }
            }
        `;
        document.head.appendChild(style);
    }

    setTimeout(() => {
        toast.style.animation = 'slideDown 0.3s ease-out reverse';
        setTimeout(() => toast.remove(), 300);
    }, 2000);
}

// 监听年份选择变化
document.getElementById('compareYear1').addEventListener('change', updateComparison);
document.getElementById('compareYear2').addEventListener('change', updateComparison);

// 点击弹窗外部关闭
document.getElementById('allRecordsModal').addEventListener('click', function(e) {
    if (e.target === this) {
        closeModal();
    }
});