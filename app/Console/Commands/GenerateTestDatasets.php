<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class GenerateTestDatasets extends Command
{
    protected $signature = 'app:generate-test-datasets';
    protected $description = 'توليد ملفات بيانات ضخمة ومعقدة لاختبار محركات التحليل الحتمي.';

 public function handle()
    {

        $directory = storage_path('app/test_datasets');


        if (!is_dir($directory)) {
            mkdir($directory, 0777, true);
        }

        $this->info('جاري توليد ملفات البيانات الضخمة (Stress Testing)... يرجى الانتظار.');

        $this->generateNGO();
        $this->generateFMCG();
        $this->generateFinance();
        $this->generatePharma();

        $this->info('تم توليد جميع الملفات بنجاح في مجلد: storage/app/test_datasets');
    }

    private function generateNGO()
    {
        $path = storage_path('app/test_datasets/ngo_beneficiaries.csv');
        $file = fopen($path, 'w');
        fputcsv($file, ['ID', 'Beneficiary_Name', 'Phone_Number', 'City', 'Family_Size']);

        for ($i = 1; $i <= 50000; $i++) {

            $name = ($i % 15 == 0) ? "  أحمد    محمد   علي  " : "مستفيد رقم $i";


            $phone = ($i % 100 == 0) ? "0933111222" : "09" . rand(10000000, 99999999);

            fputcsv($file, [$i, $name, $phone, 'دمشق', rand(1, 10)]);
        }
        fclose($file);
        $this->info('- تم توليد ملف المنظمات (ngo_beneficiaries.csv) - 50,000 صف.');
    }


    private function generateFMCG()
    {
        $path = storage_path('app/test_datasets/fmcg_sales.csv');
        $file = fopen($path, 'w');
        fputcsv($file, ['Transaction_ID', 'Product_Name', 'Quantity', 'Unit_Price', 'Total_Price']);

        for ($i = 1; $i <= 100000; $i++) {

            $product = "منتج_استهلاكي_" . rand(1, 650);
            $qty = rand(1, 50);
            $price = rand(10, 500);
            fputcsv($file, [$i, $product, $qty, $price, $qty * $price]);
        }
        fclose($file);
        $this->info('- تم توليد ملف المبيعات (fmcg_sales.csv) - 100,000 صف.');
    }

    private function generateFinance()
    {
        $path = storage_path('app/test_datasets/finance_remittances.csv');
        $file = fopen($path, 'w');
        fputcsv($file, ['Transfer_ID', 'Amount_USD', 'Transfer_Fee', 'Status']);

        for ($i = 1; $i <= 20000; $i++) {

            $amount = ($i === 5000 || $i === 15000) ? 750000 : rand(100, 2000);


            $fee = 15;

            fputcsv($file, [$i, $amount, $fee, 'Completed']);
        }
        fclose($file);
        $this->info('- تم توليد ملف الصرافة (finance_remittances.csv) - 20,000 صف.');
    }


    private function generatePharma()
    {
        $path = storage_path('app/test_datasets/pharma_inventory.csv');
        $file = fopen($path, 'w');
        fputcsv($file, ['Item_Code', 'Medicine_Name', 'Expiry_Date', 'Stock_Quantity']);

        for ($i = 1; $i <= 30000; $i++) {
            
            $expiry = "2027-12-01";
            if ($i % 50 == 0) $expiry = "";
            if ($i % 75 == 0) $expiry = "غير معروف";

            fputcsv($file, ["MED-$i", "دواء_$i", $expiry, rand(0, 1000)]);
        }
        fclose($file);
        $this->info('- تم توليد ملف الأدوية (pharma_inventory.csv) - 30,000 صف.');
    }
}
